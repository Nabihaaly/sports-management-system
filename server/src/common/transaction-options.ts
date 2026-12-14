// The database is remote, so a transaction with several queries can take
// longer than Prisma's 5-second default. Give multi-step transactions room.
export const TX_OPTIONS = {
  maxWait: 10000,
  timeout: 20000,
};
