import { Router } from 'express';
import { CompaniesController } from './companies.controller';
import { requireAuth } from '@/middleware/auth.middleware';
import { validate } from '@/middleware/validate.middleware';
import { SearchCompanySchema } from './companies.dto';

const router = Router();
const controller = new CompaniesController();

// All company search operations require an authenticated user
router.post('/search', requireAuth, validate(SearchCompanySchema), controller.search);

export { router as companiesRouter };
