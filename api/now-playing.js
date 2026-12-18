import { cached, macTrack, readEndpoint, spotifyReader } from "../scripts/lately.mjs";

const { SPOTIFY_CLIENT_ID: id, SPOTIFY_REFRESH_TOKEN: token } = process.env;
const desktop = process.argv.includes("--local") && process.platform === "darwin";
const spotify = id && token ? spotifyReader(id, token) : desktop ? macTrack : null;
const now = spotify && cached(spotify, 10000);

export default readEndpoint(async () => {
  const song = await now?.();
  return song === undefined ? { offline: true } : { song };
});
