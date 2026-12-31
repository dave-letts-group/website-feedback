-- Sign-up stored the text "letts-setup" instead of the person's LettsAuth id.
-- Clearing it lets that account link by verified email at the next sign-in.
UPDATE "Admin" SET "lettsSub" = NULL WHERE "lettsSub" = 'letts-setup';
