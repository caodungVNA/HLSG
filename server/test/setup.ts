process.env.TRACKERRT_DB = ':memory:';
process.env.NODE_ENV = 'test';
process.env.AI_REVIEW = 'off';
process.env.DATA_DIR = process.env.DATA_DIR ?? 'data-test';
