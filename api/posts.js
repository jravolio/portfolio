import { cached, readEndpoint, readPosts } from "../scripts/lately.mjs";

const posts = cached(readPosts, 30 * 60 * 1000);

export default readEndpoint(async () => ({ posts: await posts() || [] }));
