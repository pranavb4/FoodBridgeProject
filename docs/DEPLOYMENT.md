# FoodBridge release checklist

1. Push main and verify the FoodBridge CI run for the intended commit. Confirm the four-role integration test passed with no skips and review the production dependency audit.
2. Prepare a separate Atlas database for the public demo. Use a dedicated database account scoped to that database. Keep demo accounts and real donor information out of it. Configure the service outbound IP ranges in Atlas.
3. Use the repository root render.yaml in Render. Review the plan and service name before applying. Enter MONGODB_URI privately in Render. The blueprint generates JWT_SECRET. No client build secrets or admin password are needed. Use the same URL for React and the API.
4. Seed an administrator once from a trusted machine using npm run seed with MONGODB_URI, ADMIN_EMAIL and ADMIN_PASSWORD supplied privately and NODE_ENV set to production. Use a unique password of at least 12 characters and at most 72 bytes. Clear temporary environment values afterward. Avoid the demo flag.
5. Check the deployment logs and run npm run check:deployment -- https://YOUR-SERVICE.onrender.com with the actual service URL. The check reads health, root HTML, the React bundle and unauthorized API responses. It makes no writes.
6. Follow [the demonstration](DEMO.md) with synthetic data and separate test accounts. Verify that a failed OTP leaves the donation pending and only one distribution earns a simulated credit. Do not publish private addresses or OTPs.
7. For a failed rollout, suspend automatic releases, restore the last successful deployment, run the URL check again and investigate the failed CI or runtime logs. A code rollback does not reverse database writes.

This educational demo uses simulated payments. Identity verification, food handling and distribution require independent oversight before real-world use.
