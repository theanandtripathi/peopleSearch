import { Request, Response, NextFunction } from 'express';
import { AdminService } from './admin.service';
import { ApiResponse } from '@/common/response/api-response';
import { UserPlan } from '@prisma/client';

export class AdminController {
  private service: AdminService;

  constructor() {
    this.service = new AdminService();
  }

  getStats = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await this.service.getStats();
      res.status(200).json(ApiResponse.success(stats));
    } catch (error) {
      next(error);
    }
  };

  getUsers = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const search = req.query.search as string | undefined;
      const plan = req.query.plan as UserPlan | undefined;

      const users = await this.service.getUsers(search, plan);
      res.status(200).json(ApiResponse.success(users));
    } catch (error) {
      next(error);
    }
  };

  updateUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const result = await this.service.updateUser(id, req.body);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  deleteUser = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      await this.service.deleteUser(id);
      res.status(200).json(ApiResponse.success({ message: 'User deleted successfully' }));
    } catch (error) {
      next(error);
    }
  };

  getSupportQueries = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resolvedParam = req.query.resolved as string | undefined;
      let resolved: boolean | undefined;
      if (resolvedParam === 'true') resolved = true;
      if (resolvedParam === 'false') resolved = false;

      const queries = await this.service.getSupportQueries(resolved);
      res.status(200).json(ApiResponse.success(queries));
    } catch (error) {
      next(error);
    }
  };

  toggleSupportQuery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const { resolved } = req.body;
      const result = await this.service.toggleSupportQuery(id, resolved);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  deleteSupportQuery = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      await this.service.deleteSupportQuery(id);
      res.status(200).json(ApiResponse.success({ message: 'Support query deleted successfully' }));
    } catch (error) {
      next(error);
    }
  };

  // Plans Management
  getPlans = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const plans = await this.service.getPlans();
      res.status(200).json(ApiResponse.success(plans));
    } catch (error) {
      next(error);
    }
  };

  createPlan = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.createPlan(req.body);
      res.status(201).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  updatePlan = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const result = await this.service.updatePlan(id, req.body);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  deletePlan = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      await this.service.deletePlan(id);
      res.status(200).json(ApiResponse.success({ message: 'Plan deleted successfully' }));
    } catch (error) {
      next(error);
    }
  };

  // Coupons Management
  getCoupons = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const coupons = await this.service.getCoupons();
      res.status(200).json(ApiResponse.success(coupons));
    } catch (error) {
      next(error);
    }
  };

  createCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.createCoupon(req.body);
      res.status(201).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  updateCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      const result = await this.service.updateCoupon(id, req.body);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  deleteCoupon = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { id } = req.params;
      await this.service.deleteCoupon(id);
      res.status(200).json(ApiResponse.success({ message: 'Coupon deleted successfully' }));
    } catch (error) {
      next(error);
    }
  };
}
