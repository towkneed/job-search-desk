# Set up a private desk

## One trusted computer

Use this path for a personal desk without a ChatGPT subscription. Install Git and Node.js 24 with npm, or use your existing Node.js 22 installation if it is at least 22.22.1. Clone once, then start the server.

```sh
git clone https://github.com/towkneed/job-search-desk.git
cd job-search-desk
bash install-dependencies.sh
cd web
npm start
```

Type `http://127.0.0.1:4317` directly into your browser. Opening the URL from an unrelated website can trigger the origin check. Confirm **My desk**. Save a fictional job, stop with Ctrl+C and run `npm start` again. Verify the job survived. You can close the test lead. To avoid leaving a test record, use a disposable OS account for this exercise.

The personal database is `~/.local/share/job-search-desk/desk.sqlite`. Anyone able to use the port on the same computer can read it. Use a dedicated trusted machine or user environment. Do not bind to a public interface, forward the port, or put it behind a public tunnel. Keep a [backup](user-guide.md#7-back-up-and-restore) before updating the checkout. After updating, run `bash install-dependencies.sh` again from the repository root and restart. If an upgrade fails, restore the prior checkout, its dependencies and the matching backup.

## Optional private ChatGPT Site

Check [plan availability](../README.md#chatgpt-and-hosting) and workspace settings first. The repository includes reference adapters. Provisioning a Site, authentication, database binding and tool registration are separate deployment steps. Running the local server will not create or synchronize a Site.

Start a private Site using only the public source. Here is a starting prompt for a builder with access to those files.

> Build a single-owner private Job Search Desk. Use web/app, web/lib, web/public and the React entry point. Preserve the @ path alias. Use web/server/api.ts and records.ts with web/sites/adapter.ts. Apply web/sites/schema.sql to a new private D1-compatible database once. Serve the two API paths from the same origin. Resolve the signed-in identity on the server and require an explicit owner match before serving data. Reject unauthenticated requests. Leave the database empty. Leave chat tools disabled until the owner opts in. Show me the access checks and test them with synthetic data before adding any personal records.

### Integration checklist

1. Use the host’s supported identity middleware. Configure an owner ID on the server. Derive the caller’s stable ID from a verified session. Never accept an identity supplied by a form field, query parameter or arbitrary request header.
2. Bind a fresh database and apply [the schema](../web/sites/schema.sql). Its key is the pair of owner and job ID. Do not run this migration against the local SQLite file. Use a migration ledger so the initial table is created once.
3. Mount `hosted(request, db, verifiedUser, ownerId)` on `/api/desk` and `/api/interview-ids`. Enforce same-origin browser writes, request-size limits, HTTPS, private responses and the host’s CSRF protections. Keep the Node server, demo fixtures and home-directory storage out of the hosted build.
4. For optional chat access, put [handleMcp](../web/sites/mcp.ts) behind the same verified owner check. Pass `scoped(db, verifiedUser)` only after authorization. Use the host’s supported tool registration and confirm the protocol version there. Review [tool access](api-reference.md#optional-chat-tools) before permitting reads or writes. Never use a public unauthenticated endpoint.
5. Test with a signed-out browser and another account. Both must be denied records, ID downloads and tool calls. Verify that the owner can save, reload, reject a stale edit and export a fictional job. Confirm backup and restore through the hosting provider. Stop here if you cannot verify isolation.

## Connect Interview Notes to your own Site

The [desktop app](../desktop/README.md) uses the local address by default. For a hosted desk, use the actual HTTPS origin of your private app. Replace the example below. Use no path, query, token or credentials. Preserve any previous setting first.

```sh
umask 077
mkdir -p ~/.config/job-search-desk
printf '%s\n' 'https://desk.example.org' > ~/.config/job-search-desk/origin
```

Restart Interview Notes, sign in with the default browser, then use **Sync IDs**. Check the job and round before linking a file. To switch back, set the file to `http://127.0.0.1:4317`, restart and sync again. The desktop cache and archives are local to the OS account. Use separate accounts for unrelated desks. Switching origins does not migrate records.
