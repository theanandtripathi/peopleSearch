import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { AuthRepository } from './auth.repository';
import { RegisterInput, LoginInput, RefreshTokenInput, GoogleAuthInput } from './auth.dto';
import { ConflictError, UnauthorizedError } from '@/common/errors/app.error';
import { env } from '@/config/env';
import { AuthProvider } from '@prisma/client';
import { logger } from '@/config/logger';

interface TokenResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    fullName: string;
    plan: string;
    role: string;
    avatarUrl: string | null;
  };
}

export class AuthService {
  private repository: AuthRepository;

  constructor() {
    this.repository = new AuthRepository();
  }

  async register(input: RegisterInput, ip: string): Promise<TokenResponse> {
    const existingUser = await this.repository.findByEmail(input.email);
    if (existingUser) {
      throw new ConflictError('User');
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    // Check if a user with the same device IP exists
    const existingUserByIp = await this.repository.findByIp(ip);
    let user;

    if (existingUserByIp) {
      // Override the existing user's email with the new email!
      const { prisma } = await import('@/config/database');
      user = await prisma.user.update({
        where: { id: existingUserByIp.id },
        data: {
          email: input.email.toLowerCase(),
          password: passwordHash,
          fullName: input.fullName,
          authProvider: AuthProvider.EMAIL,
          googleId: null, // Clear Google ID since they are switching to email
          emailVerified: false,
          emailVerifiedAt: null,
          lastIpAddress: ip,
          lastLoginAt: new Date(),
        },
      });
      logger.info('Overrode existing user email due to matching device IP on registration', {
        previousEmail: existingUserByIp.email,
        newEmail: user.email,
        userId: user.id,
        ip,
      });
    } else {
      user = await this.repository.createUser({
        email: input.email,
        password: passwordHash,
        fullName: input.fullName,
        authProvider: AuthProvider.EMAIL,
        emailVerified: false,
        lastIpAddress: ip,
      });
      logger.info('User registered successfully', { userId: user.id, ip });
    }

    const tokens = this.generateTokens(user.id, user.email, user.plan, user.role);
    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        plan: user.plan,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  async login(input: LoginInput, ip: string): Promise<TokenResponse> {
    const user = await this.repository.findByEmail(input.email);
    if (!user || !user.password) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const passwordMatches = await bcrypt.compare(input.password, user.password);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }

    await this.repository.updateLastLoginAndIp(user.id, ip);
    logger.info('User logged in successfully', { userId: user.id, ip });

    const tokens = this.generateTokens(user.id, user.email, user.plan, user.role);
    return {
      ...tokens,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        plan: user.plan,
        role: user.role,
        avatarUrl: user.avatarUrl,
      },
    };
  }

  async refresh(input: RefreshTokenInput): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const payload = jwt.verify(input.refreshToken, env.JWT_REFRESH_SECRET) as { sub: string };
      const user = await this.repository.findById(payload.sub);
      if (!user) {
        throw new UnauthorizedError('User not found');
      }

      // Generate new tokens (implementing rotation)
      return this.generateTokens(user.id, user.email, user.plan, user.role);
    } catch (error) {
      logger.warn('Refresh token validation failed', { error: error instanceof Error ? error.message : String(error) });
      throw new UnauthorizedError('Invalid or expired refresh token');
    }
  }

  async googleAuth(input: GoogleAuthInput, ip: string): Promise<TokenResponse> {
    try {
      logger.info('Validating Google ID token...');
      const googleResponse = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${input.idToken}`);
      
      if (!googleResponse.ok) {
        throw new Error('Google token info endpoint returned error status');
      }

      const googlePayload = (await googleResponse.json()) as any;
      
      if (!googlePayload.email) {
        throw new Error('Google identity does not contain email');
      }

      const email = googlePayload.email.toLowerCase();
      const googleId = googlePayload.sub;
      const fullName = googlePayload.name || email.split('@')[0];
      const avatarUrl = googlePayload.picture || null;

      let user = await this.repository.findByGoogleId(googleId);

      if (!user) {
        // Double check by email in case they signed up with password first
        user = await this.repository.findByEmail(email);
        
        if (user) {
          // Link Google ID to existing user account
          const { prisma } = await import('@/config/database');
          user = await prisma.user.update({
            where: { id: user.id },
            data: {
              googleId,
              emailVerified: true,
              authProvider: AuthProvider.GOOGLE,
              avatarUrl: user.avatarUrl || avatarUrl,
              lastIpAddress: ip,
            },
          });
          logger.info('Linked Google account to existing user email', { userId: user.id });
        } else {
          // Search by IP if no googleId and no email match
          const existingUserByIp = await this.repository.findByIp(ip);
          if (existingUserByIp) {
            // Override the existing user's email with the new Google email!
            const { prisma } = await import('@/config/database');
            user = await prisma.user.update({
              where: { id: existingUserByIp.id },
              data: {
                email,
                googleId,
                emailVerified: true,
                authProvider: AuthProvider.GOOGLE,
                fullName,
                avatarUrl: avatarUrl || existingUserByIp.avatarUrl,
                password: null, // Clear password since they are switching to Google Auth
                lastIpAddress: ip,
              },
            });
            logger.info('Overrode existing user email with new Google email due to matching device IP', {
              previousEmail: existingUserByIp.email,
              newEmail: email,
              userId: user.id,
              ip,
            });
          } else {
            // Create new user
            user = await this.repository.createUser({
              email,
              fullName,
              authProvider: AuthProvider.GOOGLE,
              googleId,
              emailVerified: true,
              avatarUrl,
              lastIpAddress: ip,
            });
            logger.info('Created new Google user', { userId: user.id, ip });
          }
        }
      } else {
        // If user exists, update last active avatar/name if changed, and IP
        const { prisma } = await import('@/config/database');
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            fullName,
            avatarUrl: avatarUrl || user.avatarUrl,
            lastIpAddress: ip,
          },
        });
      }

      await this.repository.updateLastLoginAndIp(user.id, ip);
      const tokens = this.generateTokens(user.id, user.email, user.plan, user.role);

      return {
        ...tokens,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          plan: user.plan,
          role: user.role,
          avatarUrl: user.avatarUrl,
        },
      };
    } catch (error) {
      logger.error('Google Auth validation failed', { error: error instanceof Error ? error.message : String(error) });
      throw new UnauthorizedError('Google sign-in verification failed');
    }
  }

  private generateTokens(userId: string, email: string, plan: string, role: string): { accessToken: string; refreshToken: string } {
    const accessToken = jwt.sign(
      { sub: userId, email, plan, role },
      env.JWT_ACCESS_SECRET,
      { expiresIn: env.JWT_ACCESS_EXPIRES_IN as any }
    );

    const refreshToken = jwt.sign(
      { sub: userId },
      env.JWT_REFRESH_SECRET,
      { expiresIn: env.JWT_REFRESH_EXPIRES_IN as any }
    );

    return { accessToken, refreshToken };
  }
}
