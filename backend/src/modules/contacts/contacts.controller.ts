import { Request, Response, NextFunction } from 'express';
import { ContactsService } from './contacts.service';
import { ApiResponse } from '@/common/response/api-response';

export class ContactsController {
  private service: ContactsService;

  constructor() {
    this.service = new ContactsService();
  }

  getContacts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Inputs are validated and parsed via validate middleware
      const result = await this.service.getContactsByCompany(req.query as any, req.user?.id);
      
      res.status(200).json(
        ApiResponse.paginated(
          result.contacts,
          result.total,
          Number(req.query.page) || 1,
          Number(req.query.limit) || 50
        )
      );
    } catch (error) {
      next(error);
    }
  };

  enrichLinkedin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { linkedinUrl } = req.body;
      const contact = await this.service.enrichLinkedin(linkedinUrl, req.user?.id);
      
      res.status(200).json(ApiResponse.success(contact));
    } catch (error) {
      next(error);
    }
  };
}
