# Ultiro Netlify Functions

This directory contains serverless functions for the Ultiro website that are deployed to Netlify.

## Functions

- `send-email.js` - Handles form submissions and sends emails using Nodemailer

## Deployment Notes

1. Make sure all environment variables are set in the Netlify dashboard:
   - `EMAIL_USER_GENERAL`
   - `EMAIL_PASS_GENERAL`
   - `EMAIL_TO_GENERAL`
   - `EMAIL_TO_FOUNDER_GROUP`
   - `EMAIL_TO_PARTNER_GROUP`
   - `EMAIL_USER_CAREERS`
   - `EMAIL_PASS_CAREERS`
   - `EMAIL_TO_CAREERS`
   - `EMAIL_USER_INFO`
   - `EMAIL_PASS_INFO`
   - `EMAIL_TO_INFO`

2. The functions directory is specified in `netlify.toml`

3. API endpoints are accessible at `/.netlify/functions/[function-name]`
