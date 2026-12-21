function pagination(query = {}, defaultLimit = 24, maxLimit = 50) {
  const positive = (value, fallback, max) => {
    const number = Number(value);
    return Number.isSafeInteger(number) && number > 0 ? Math.min(number, max) : fallback;
  };
  const page = positive(query.page, 1, 1000000);
  const limit = positive(query.limit, defaultLimit, maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}
module.exports = pagination;
