import bcrypt from "bcrypt";
import session from "express-session";
import type { Express, Request, Response, NextFunction } from "express";
import connectPg from "connect-pg-simple";
import { storage } from "./storage";
import { registerUserSchema, loginUserSchema, type RegisterUser, type LoginUser, type User, type SafeUser } from "@shared/schema";

export function getSession() {
  // SECURITY: Validate SESSION_SECRET exists and is strong enough
  if (!process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET environment variable is required");
  }
  if (process.env.SESSION_SECRET.length < 32) {
    throw new Error("SESSION_SECRET must be at least 32 characters long for security");
  }

  const sessionTtl = 7 * 24 * 60 * 60 * 1000; // 1 week
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });
  return session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax", // SECURITY: CSRF protection
      maxAge: sessionTtl,
    },
  });
}

export async function setupCustomAuth(app: Express) {
  app.set("trust proxy", 1);
  app.use(getSession());
}

export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
}

export async function comparePassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface AuthenticatedUser extends SafeUser {
  claims: {
    sub: string;
    email: string;
    first_name: string;
    last_name: string;
  };
}

export const isAuthenticated = async (req: Request, res: Response, next: NextFunction) => {
  if (req.session?.userId) {
    try {
      // SECURITY: Always fetch fresh user data from database to prevent stale/missing session data crashes
      const user = await storage.getUser(req.session.userId);
      if (!user) {
        // User no longer exists, destroy session
        req.session.destroy((err) => {
          if (err) console.error('Session destroy error:', err);
        });
        return res.status(401).json({ message: "Unauthorized" });
      }
      
      if (!user.isActive) {
        // User is deactivated, destroy session
        req.session.destroy((err) => {
          if (err) console.error('Session destroy error:', err);
        });
        return res.status(401).json({ message: "Account deactivated" });
      }
      
      // Create safe user object without sensitive data
      const { passwordHash, resetPasswordToken, resetPasswordExpires, ...safeUser } = user;
      
      // Update session with fresh safe user data
      req.session.user = safeUser as SafeUser;
      
      // SECURITY: Always populate req.user to prevent crashes
      (req as any).user = {
        ...safeUser,
        claims: {
          sub: req.session.userId,
          email: safeUser.email,
          first_name: safeUser.firstName,
          last_name: safeUser.lastName,
        },
      } as AuthenticatedUser;
      
      return next();
    } catch (error) {
      console.error('Authentication error:', error);
      return res.status(500).json({ message: "Authentication failed" });
    }
  }
  res.status(401).json({ message: "Unauthorized" });
};

export async function registerUser(userData: RegisterUser): Promise<{ success: boolean; user?: any; error?: string }> {
  try {
    // Check if user already exists
    const existingUser = await storage.getUserByEmail(userData.email);
    if (existingUser) {
      return { success: false, error: "User already exists with this email" };
    }

    // Hash password
    const passwordHash = await hashPassword(userData.password);

    // Create user
    const user = await storage.createUser({
      email: userData.email,
      passwordHash,
      firstName: userData.firstName,
      lastName: userData.lastName,
      role: userData.role || "user",
      department: userData.department,
      position: userData.position,
      employeeId: userData.employeeId,
      joinDate: userData.joinDate,
      isActive: true,
      isEmailVerified: false,
    });

    // SECURITY: Remove sensitive data from response
    const { passwordHash: _, resetPasswordToken, resetPasswordExpires, ...safeUser } = user;
    return { success: true, user: safeUser as SafeUser };
  } catch (error) {
    console.error("Registration error:", error);
    return { success: false, error: "Registration failed" };
  }
}

export async function loginUser(credentials: LoginUser): Promise<{ success: boolean; user?: any; error?: string }> {
  try {
    // Find user by email
    const user = await storage.getUserByEmail(credentials.email);
    if (!user) {
      return { success: false, error: "Invalid email or password" };
    }

    // Check if user is active
    if (!user.isActive) {
      return { success: false, error: "Account is deactivated" };
    }

    // Verify password
    const isPasswordValid = await comparePassword(credentials.password, user.passwordHash);
    if (!isPasswordValid) {
      return { success: false, error: "Invalid email or password" };
    }

    // SECURITY: Remove sensitive data from response
    const { passwordHash: _, resetPasswordToken, resetPasswordExpires, ...safeUser } = user;
    return { success: true, user: safeUser as SafeUser };
  } catch (error) {
    console.error("Login error:", error);
    return { success: false, error: "Login failed" };
  }
}

// Extend session interface
declare module "express-session" {
  interface SessionData {
    userId?: string;
    user?: SafeUser;  // SECURITY: Use SafeUser type to prevent sensitive data in sessions
  }
}