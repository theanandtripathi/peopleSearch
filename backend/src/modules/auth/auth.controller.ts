import { Request, Response, NextFunction } from 'express';
import { AuthService } from './auth.service';
import { ApiResponse } from '@/common/response/api-response';

export class AuthController {
  private service: AuthService;

  constructor() {
    this.service = new AuthService();
  }

  private getClientIp(req: Request): string {
    const headerIp = (req.headers['x-device-ip'] as string) || (req.body?.deviceIp as string);
    if (headerIp) return headerIp;

    const forwarded = req.headers['x-forwarded-for'] as string;
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.socket.remoteAddress || '127.0.0.1';
  }

  register = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ip = this.getClientIp(req);
      const result = await this.service.register(req.body, ip);
      res.status(201).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ip = this.getClientIp(req);
      const result = await this.service.login(req.body, ip);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  refresh = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.refresh(req.body);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };

  googleAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ip = this.getClientIp(req);
      const result = await this.service.googleAuth(req.body, ip);
      res.status(200).json(ApiResponse.success(result));
    } catch (error) {
      next(error);
    }
  };
}
