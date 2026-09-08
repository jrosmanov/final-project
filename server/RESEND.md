# Resend ticket email setup

Ticket emails are sent only by the Express backend. Set these variables in the
backend environment (and in the `temas-api` Render service):

```env
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL="TƏMAS Tickets <tickets@updates.yourdomain.com>"
RESEND_REPLY_TO_EMAIL=novruzzadetunar44@gmail.com
```

## Sender verification

`gmail.com` is a public/shared domain, so `novruzzadetunar44@gmail.com` cannot
be used as a Resend `From` address. The closest valid setup is to keep that
address as `Reply-To` and send from a domain or subdomain you own:

1. Add your domain in the Resend dashboard (a dedicated subdomain such as
   `updates.yourdomain.com` is recommended).
2. Add the SPF and DKIM records supplied by Resend to your DNS provider.
3. Wait until the domain is `verified`.
4. Set `RESEND_FROM_EMAIL` to an address on that exact verified domain. Once
   the domain is verified, Resend permits any local part such as `tickets@` or
   `no-reply@`; the mailbox itself does not have to be separately registered.

The Resend testing address `onboarding@resend.dev` can send only to the email
address belonging to the Resend account. It is not a production substitute for
domain verification and will not deliver tickets to arbitrary users.

If either `RESEND_API_KEY` or `RESEND_FROM_EMAIL` is absent, the API logs a
configuration warning and skips email without rolling back ticket state.
