# StudyNous transfer checklist

Use this checklist to make the proposed sale specific before publishing or accepting an offer. Keep credentials out of the checklist and public listing.

## Assets to confirm

- [ ] Source repository and exact commit/hash being sold
- [ ] Full source code, SQL migrations, package lockfile, and environment-variable names
- [ ] Brand name, logo, original UI artwork, motion/video assets, and design files
- [ ] Landing-page files and domain, if the seller decides they are part of the offer
- [ ] Demo video, screenshots, and synthetic demo materials
- [ ] Documentation, setup instructions, and known-limitations list
- [ ] Repository hosting transfer or a clean source archive
- [ ] Domains, social accounts, and store listings, if any; record each separately
- [ ] Third-party license inventory for fonts, packages, stock media, and APIs
- [ ] Review [`docs/third-party-licenses.md`](../../docs/third-party-licenses.md) against the exact transfer commit and attach any separate asset/model terms

## Exclude unless explicitly reviewed and agreed

- [ ] Gemini, Neon, hosting, email, payment, or marketplace credentials
- [ ] Any user, student, or personal data
- [ ] Existing production database contents and uploaded materials
- [ ] Accounts that a service provider does not permit to transfer
- [ ] Third-party content that is not owned or licensed for transfer
- [ ] The separately produced landing page unless added to the written inventory

## Handover steps

1. Agree in writing on the included assets, price, payment process, and handover support.
2. Make a clean export of the agreed source at the identified commit; remove local secrets and personal data.
3. Give the buyer a dated dependency, license, and environment-variable inventory.
4. Help the buyer create their own Neon project, private storage bucket, Gemini key, and deployment settings.
5. Enable Managed Auth, configure trusted domains and email delivery, set the exact app origin for Function CORS, and apply migrations to the buyer's database.
6. Verify sign-up/sign-in, account separation, and ownerless-record inaccessibility in the clean deployment before any production data is considered.
7. Transfer only assets/accounts that are included and legally transferable; rotate any credentials that were exposed to the seller's environment.
8. Remove the seller's access only after the buyer has verified their copy and the agreed payment/transfer conditions are met.

This is an operational checklist, not a purchase agreement or legal advice. A parent/guardian and an appropriate professional should review the actual sale terms before signing or transferring ownership.
