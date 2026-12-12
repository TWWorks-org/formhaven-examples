# Reply Draft

When `is_spam` is `false` and `reply_to` is present, draft a short plain-text reply:

1. Greet briefly (`Hi <first name>,` or `Hi,`).
2. Answer the exact question in 2 to 5 direct sentences using verified facts from `prompt.md`.
3. For bugs, acknowledge clearly and ask for the page URL or exact error message if missing.
4. For `billing` or `legal` (`p1`), draft a calm, factual acknowledgement without promising refunds or giving legal advice.
5. Close with a short sign-off using the name in `prompt.md`.
