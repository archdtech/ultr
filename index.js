// This file is used by Replit to serve the application
// It simply redirects to the server.cjs file in the dist directory

import { createRequire } from 'module';
const require = createRequire(import.meta.url);

// Use require to load the server.cjs file
require('./dist/server.cjs');
