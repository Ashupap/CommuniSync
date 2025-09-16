#!/bin/bash

# WorkHub Communication & HRMS Platform - Linux (Ubuntu) Deployment Script
# Run this script with sudo privileges

set -e  # Exit on any error

# Configuration variables
APP_DIRECTORY="/opt/workhub"
DATABASE_NAME="workhub_db"
DATABASE_USER="workhub_user"
DATABASE_PASSWORD=""
SESSION_SECRET=""
PORT=5000
NODE_VERSION="20"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${CYAN}=== $1 ===${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

# Function to generate secure random string
generate_secure_string() {
    openssl rand -base64 32 | tr -d "=+/" | cut -c1-${1:-32}
}

# Check if running as root or with sudo
check_privileges() {
    if [[ $EUID -ne 0 ]]; then
        print_error "This script must be run as root or with sudo privileges"
        echo "Usage: sudo ./deploy-linux.sh"
        exit 1
    fi
}

# Generate secure secrets if not provided
generate_secrets() {
    if [[ -z "$DATABASE_PASSWORD" ]]; then
        DATABASE_PASSWORD=$(generate_secure_string 16)
        print_warning "Generated database password: $DATABASE_PASSWORD"
    fi

    if [[ -z "$SESSION_SECRET" ]]; then
        SESSION_SECRET=$(generate_secure_string 64)
    fi
}

# Update system packages
update_system() {
    print_status "Step 1: Updating system packages"
    apt update && apt upgrade -y
    apt install -y curl wget gnupg2 software-properties-common apt-transport-https ca-certificates
    print_success "System packages updated"
}

# Install Node.js
install_nodejs() {
    print_status "Step 2: Installing Node.js $NODE_VERSION"
    
    # Remove existing Node.js installations
    apt remove -y nodejs npm || true
    
    # Install Node.js from NodeSource repository
    curl -fsSL https://deb.nodesource.com/setup_${NODE_VERSION}.x | bash -
    apt install -y nodejs
    
    # Verify installation
    node_version=$(node --version)
    npm_version=$(npm --version)
    print_success "Node.js installed: $node_version, npm: $npm_version"
}

# Install PostgreSQL
install_postgresql() {
    print_status "Step 3: Installing PostgreSQL"
    
    apt install -y postgresql postgresql-contrib
    systemctl enable postgresql
    systemctl start postgresql
    
    # Wait for PostgreSQL to be ready
    sleep 5
    
    print_success "PostgreSQL installed and started"
}

# Install Git
install_git() {
    print_status "Step 4: Installing Git"
    apt install -y git
    git_version=$(git --version)
    print_success "Git installed: $git_version"
}

# Create application directory and user
setup_application_directory() {
    print_status "Step 5: Setting up application directory"
    
    # Create workhub user if it doesn't exist
    if ! id "workhub" &>/dev/null; then
        useradd -r -s /bin/bash -d $APP_DIRECTORY workhub
        print_success "Created workhub user"
    fi
    
    # Create application directory
    mkdir -p $APP_DIRECTORY
    
    # Set ownership
    chown -R workhub:workhub $APP_DIRECTORY
    
    print_success "Application directory created: $APP_DIRECTORY"
}

# Setup application files
setup_application_files() {
    print_status "Step 6: Setting up application files"
    
    cd $APP_DIRECTORY
    
    # Check if package.json exists
    if [[ ! -f "package.json" ]]; then
        print_warning "package.json not found in $APP_DIRECTORY"
        print_warning "Please copy your WorkHub application files to $APP_DIRECTORY"
        read -p "Press Enter when files are ready, or Ctrl+C to exit..."
    fi
    
    # Install npm dependencies as workhub user
    print_status "Step 7: Installing Node.js dependencies"
    sudo -u workhub npm install --production
    
    print_success "Dependencies installed"
}

# Setup PostgreSQL database
setup_database() {
    print_status "Step 8: Setting up PostgreSQL database"
    
    # Create database user
    sudo -u postgres psql -c "CREATE USER $DATABASE_USER WITH PASSWORD '$DATABASE_PASSWORD';" || true
    
    # Create database
    sudo -u postgres psql -c "CREATE DATABASE $DATABASE_NAME OWNER $DATABASE_USER;" || true
    
    # Grant privileges
    sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE $DATABASE_NAME TO $DATABASE_USER;" || true
    
    print_success "Database setup completed"
}

# Create environment configuration
create_environment_config() {
    print_status "Step 9: Creating environment configuration"
    
    DATABASE_URL="postgresql://${DATABASE_USER}:${DATABASE_PASSWORD}@localhost:5432/${DATABASE_NAME}"
    
    cat > $APP_DIRECTORY/.env << EOF
NODE_ENV=production
PORT=$PORT
DATABASE_URL=$DATABASE_URL
PGUSER=$DATABASE_USER
PGPASSWORD=$DATABASE_PASSWORD
PGDATABASE=$DATABASE_NAME
PGHOST=localhost
PGPORT=5432
SESSION_SECRET=$SESSION_SECRET
EOF

    # Set proper permissions
    chown workhub:workhub $APP_DIRECTORY/.env
    chmod 600 $APP_DIRECTORY/.env
    
    print_success "Environment configuration created"
}

# Setup database schema
setup_database_schema() {
    print_status "Step 10: Setting up database schema"
    
    cd $APP_DIRECTORY
    
    # Run database migrations as workhub user
    if sudo -u workhub npm run db:push -- --force; then
        print_success "Database schema setup completed"
    else
        print_warning "Database schema setup failed. You may need to run 'npm run db:push -- --force' manually"
    fi
}

# Build application
build_application() {
    print_status "Step 11: Building application"
    
    cd $APP_DIRECTORY
    
    if sudo -u workhub npm run build; then
        print_success "Application built successfully"
    else
        print_warning "Build failed. The application may still work in development mode"
    fi
}

# Create systemd service
create_systemd_service() {
    print_status "Step 12: Creating systemd service"
    
    cat > /etc/systemd/system/workhub.service << EOF
[Unit]
Description=WorkHub Communication & HRMS Platform
Documentation=https://workhub.com
After=network.target postgresql.service

[Service]
Type=simple
User=workhub
WorkingDirectory=$APP_DIRECTORY
Environment=NODE_ENV=production
EnvironmentFile=$APP_DIRECTORY/.env
ExecStart=/usr/bin/node server/index.js
Restart=on-failure
RestartSec=10
KillMode=mixed
TimeoutStopSec=5
SyslogIdentifier=workhub

[Install]
WantedBy=multi-user.target
EOF

    # Reload systemd and enable service
    systemctl daemon-reload
    systemctl enable workhub
    
    print_success "Systemd service created and enabled"
}

# Configure firewall
configure_firewall() {
    print_status "Step 13: Configuring firewall"
    
    if command -v ufw &> /dev/null; then
        ufw allow $PORT/tcp
        print_success "UFW firewall rule added for port $PORT"
    elif command -v firewall-cmd &> /dev/null; then
        firewall-cmd --permanent --add-port=$PORT/tcp
        firewall-cmd --reload
        print_success "Firewalld rule added for port $PORT"
    else
        print_warning "No firewall detected. Please manually configure firewall to allow port $PORT"
    fi
}

# Install nginx reverse proxy (optional)
setup_nginx() {
    print_status "Step 14: Setting up Nginx reverse proxy (optional)"
    
    read -p "Do you want to install Nginx as a reverse proxy? (y/N): " install_nginx
    
    if [[ $install_nginx =~ ^[Yy]$ ]]; then
        apt install -y nginx
        
        # Create nginx configuration
        cat > /etc/nginx/sites-available/workhub << EOF
server {
    listen 80;
    server_name _;

    location / {
        proxy_pass http://localhost:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
    }

    location /ws {
        proxy_pass http://localhost:$PORT;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF

        # Enable site
        ln -sf /etc/nginx/sites-available/workhub /etc/nginx/sites-enabled/
        rm -f /etc/nginx/sites-enabled/default
        
        # Test and reload nginx
        nginx -t && systemctl reload nginx
        systemctl enable nginx
        
        print_success "Nginx reverse proxy configured"
    fi
}

# Main deployment function
main() {
    echo -e "${GREEN}"
    echo "=== WorkHub Platform Linux (Ubuntu) Deployment Script ==="
    echo "This script will install and configure WorkHub on Ubuntu/Debian"
    echo -e "${NC}"
    
    check_privileges
    generate_secrets
    
    update_system
    install_nodejs
    install_postgresql
    install_git
    setup_application_directory
    setup_application_files
    setup_database
    create_environment_config
    setup_database_schema
    build_application
    create_systemd_service
    configure_firewall
    setup_nginx
    
    # Final instructions
    echo ""
    print_success "=== Deployment Complete! ==="
    echo ""
    echo -e "${CYAN}Application Details:${NC}"
    echo "  - Directory: $APP_DIRECTORY"
    echo "  - Database: $DATABASE_NAME"
    echo "  - Database User: $DATABASE_USER"
    echo "  - Port: $PORT"
    echo "  - Service: workhub"
    echo ""
    echo -e "${YELLOW}To start the application:${NC}"
    echo "  systemctl start workhub"
    echo ""
    echo -e "${YELLOW}To check application status:${NC}"
    echo "  systemctl status workhub"
    echo ""
    echo -e "${YELLOW}To view logs:${NC}"
    echo "  journalctl -u workhub -f"
    echo ""
    echo -e "${YELLOW}To stop the application:${NC}"
    echo "  systemctl stop workhub"
    echo ""
    echo -e "${GREEN}Environment variables saved to: $APP_DIRECTORY/.env${NC}"
    echo -e "${YELLOW}Database password: $DATABASE_PASSWORD${NC}"
    echo ""
    echo -e "${RED}Please save this information in a secure location!${NC}"
    
    # Start the service
    read -p "Do you want to start the WorkHub service now? (Y/n): " start_service
    if [[ ! $start_service =~ ^[Nn]$ ]]; then
        systemctl start workhub
        sleep 3
        if systemctl is-active --quiet workhub; then
            print_success "WorkHub service started successfully!"
            echo "You can access the application at: http://$(hostname -I | awk '{print $1}'):$PORT"
        else
            print_error "Failed to start WorkHub service. Check logs with: journalctl -u workhub"
        fi
    fi
}

# Run main function
main "$@"