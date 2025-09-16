# WorkHub Communication & HRMS Platform

## Overview

WorkHub is a comprehensive workplace communication and HR management platform that combines real-time messaging, file sharing, announcements, and HR functionality in a single application. The platform features a modern chat system with 1:1 and group messaging, thread support, file sharing capabilities, and an integrated HRMS for employee management, leave requests, and attendance tracking. Built with React/TypeScript frontend and Node.js/Express backend, the application emphasizes real-time communication through WebSocket connections and provides role-based access control for different user types.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
The client-side is built with React 18 and TypeScript, using a component-based architecture with the following key patterns:
- **Routing**: Uses Wouter for lightweight client-side routing with authentication-based route protection
- **State Management**: React Query (TanStack Query) for server state management with optimistic updates and caching
- **UI Framework**: Shadcn/ui components built on Radix UI primitives with Tailwind CSS for styling
- **Real-time Communication**: Custom WebSocket hook for real-time messaging and notifications
- **File Upload**: Uppy integration for file uploads with dashboard interface and progress tracking
- **Form Handling**: React Hook Form with Zod validation schemas

### Backend Architecture
The server follows a layered Express.js architecture with clear separation of concerns:
- **API Layer**: RESTful routes with WebSocket server for real-time features
- **Authentication**: Replit OAuth integration with session-based authentication using connect-pg-simple
- **Data Access**: Storage abstraction layer with Drizzle ORM for type-safe database operations
- **File Storage**: Google Cloud Storage integration with object ACL (Access Control List) system for secure file sharing
- **Database**: PostgreSQL with Neon serverless connection for scalability

### Data Storage Solutions
Database schema designed for communication and HR workflows:
- **User Management**: Comprehensive user profiles with role-based permissions (admin, manager, user)
- **Messaging System**: Channels (direct, group, announcement), messages with threading, reactions, and pinning
- **HRMS Features**: Leave requests with approval workflows, attendance tracking, announcements
- **Session Storage**: Database-backed sessions for authentication persistence
- **File References**: Object metadata storage with ACL policies for secure file access

### Authentication and Authorization
Multi-layered security approach:
- **OAuth Integration**: Replit OIDC for secure user authentication
- **Session Management**: Server-side sessions with PostgreSQL storage and TTL expiration
- **Role-Based Access**: Three-tier permission system (admin/manager/user) with feature-level restrictions
- **File Security**: Object-level ACL policies for granular file access control
- **API Protection**: Authentication middleware protecting all API endpoints with automatic redirect handling

## External Dependencies

### Cloud Services
- **Neon Database**: Serverless PostgreSQL hosting with connection pooling
- **Google Cloud Storage**: Object storage for file uploads and sharing with ACL support
- **Replit Infrastructure**: OAuth provider, object storage sidecar, and development environment integration

### Third-Party Libraries
- **UI Components**: Radix UI primitives for accessible, unstyled components
- **File Upload**: Uppy for robust file upload handling with AWS S3 compatibility
- **Real-time**: Native WebSocket implementation for instant messaging and notifications
- **Database**: Drizzle ORM with Zod integration for type-safe database operations and validation
- **Development**: Vite build system with TypeScript, ESLint, and development server with HMR

### API Integrations
- **Authentication**: OpenID Connect (OIDC) with Replit as identity provider
- **Storage**: Google Cloud Storage API for file operations and ACL management
- **Database**: PostgreSQL connection via Neon serverless with automatic connection management