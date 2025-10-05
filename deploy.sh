#!/bin/bash

# Build the project
npm run build

# Ensure _redirects file exists in the dist directory
echo "/*    /index.html   200" > dist/_redirects

# Create a simple web server file if it doesn't exist
if [ ! -f "dist/server.cjs" ]; then
  cat > dist/server.cjs << 'EOL'
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 4000;
const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

const server = http.createServer((req, res) => {
  console.log(`${req.method} ${req.url}`);

  // Handle favicon requests
  if (req.url === '/favicon.ico') {
    res.statusCode = 204;
    res.end();
    return;
  }

  // Normalize URL to remove query parameters and hash
  let url = req.url.split('?')[0].split('#')[0];

  // If URL doesn't have an extension, serve index.html (SPA routing)
  if (!path.extname(url) || url === '/') {
    url = '/index.html';
  }

  // Resolve the file path
  const filePath = path.join(__dirname, url);

  // Get the file extension
  const extname = path.extname(filePath);
  const contentType = MIME_TYPES[extname] || 'application/octet-stream';

  // Read the file
  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        // File not found, serve index.html for SPA routing
        fs.readFile(path.join(__dirname, 'index.html'), (err, content) => {
          if (err) {
            res.writeHead(500);
            res.end('Error loading index.html');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'text/html' });
          res.end(content, 'utf-8');
        });
      } else {
        // Server error
        res.writeHead(500);
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      // Success
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}/`);
});
EOL
fi

# Copy configuration files
if [ -f "public/web.config" ]; then
  cp public/web.config dist/
fi

if [ -f "netlify.toml" ]; then
  cp netlify.toml dist/
fi

if [ -f "vercel.json" ]; then
  cp vercel.json dist/
fi

echo "Deployment preparation complete!"
