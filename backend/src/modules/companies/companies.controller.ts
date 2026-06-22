import { Request, Response, NextFunction } from 'express';
import { CompaniesService } from './companies.service';
import { ApiResponse } from '@/common/response/api-response';

export class CompaniesController {
  private service: CompaniesService;

  constructor() {
    this.service = new CompaniesService();
  }

  search = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { domain, lat, lng } = req.body;
      const result = await this.service.searchOrIngest(domain, lat, lng);
      
      res.status(200).json(
        ApiResponse.success(
          {
            company: result.company,
            contacts: result.contacts,
          },
          {
            cached: result.meta.cached,
            provider: result.meta.provider,
            total: result.meta.totalContacts,
          }
        )
      );
    } catch (error) {
      next(error);
    }
  };
}
