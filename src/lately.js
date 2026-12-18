function setupLately() {
  const section = document.querySelector("#lately");
  const radio = document.querySelector("#radio");
  const status = document.querySelector("#listener");
  const spotify = /** @type {HTMLAnchorElement} */ (document.querySelector("#spotify"));
  const profile = /** @type {HTMLAnchorElement} */ (document.querySelector("#profile"));
  const list = document.querySelector("#posts");
  if (!section || !radio || !status || !list || window.location.protocol === "file:") return;

  const date = new Intl.DateTimeFormat("en-US", {month:"short", day:"numeric", year:"numeric", timeZone:"UTC"});
  const cards = [...list.querySelectorAll("li")];
  const posters = new Map(cards.map(item => [item.querySelector("a")?.href, item.querySelector("img")?.src]));
  function updateCard(post, index) {
    const item = cards[index] ??= /** @type {HTMLLIElement} */ (cards[0].cloneNode(true));
    const link = item.querySelector("a");
    const day = item.querySelector("time");
    const text = item.querySelector(".post-text");
    const preview = item.querySelector("span.post-media");
    const video = item.querySelector("span.post-video");
    if (!link || !day || !text || !preview || !video) return item;
    const href = profile.href + "/status/" + post.id;
    if (link.href === href && text.textContent === post.text && (!post.media || !preview.hasAttribute("hidden"))) return item;
    link.href = href;
    day.dateTime = post.date;
    day.textContent = date.format(new Date(post.date));
    text.textContent = post.text;
    preview.toggleAttribute("hidden", !post.media);
    if (post.media) {
      const img = document.createElement("img");
      img.alt = post.media.alt || "";
      img.referrerPolicy = "no-referrer";
      img.onerror = () => preview.setAttribute("hidden", "");
      img.src = posters.get(link.href) || post.media.url;
      video.toggleAttribute("hidden", !post.media.video);
      video.textContent = post.media.duration || "Video";
      preview.replaceChildren(img, video);
    }
    return item;
  }

  async function get(path, timeout) {
    try {
      const response = await window.fetch(path, {signal: window.AbortSignal.timeout(timeout)});
      if (response.ok) return await response.json();
    } catch {
      // A static host keeps the embedded posts and the radio's offline state.
    }
  }

  let nextPosts = 0;
  let previousSong = "";
  let fetching = false;
  let visible = false;
  let timer = 0;
  const update = async () => {
    window.clearTimeout(timer);
    if (!visible || document.hidden || fetching) return;
    if (Date.now() >= nextPosts) {
      nextPosts = Date.now() + 1800000;
      get("/api/posts", 24000).then(data => {
        if (!Array.isArray(data?.posts) || !data.posts.length || list.matches(":focus-within")) return;
        const rows = data.posts.slice(0, 3).map(updateCard);
        if (list.childElementCount !== rows.length) list.replaceChildren(...rows);
      });
    }
    fetching = true;
    const data = await get("/api/now-playing", 12000);
    fetching = false;
    const song = data?.song;
    const key = song?.id || (data?.song === null ? "idle" : "offline");
    if (key !== previousSong) {
      previousSong = key;
      radio.classList.toggle("on-air", !!song);
      spotify.href = "https://open.spotify.com/";
      if (song) {
        const link = document.createElement("a");
        link.href = spotify.href = "https://open.spotify.com/track/" + song.id;
        link.textContent = song.title;
        status.replaceChildren(link, " by " + song.artist);
      } else {
        status.textContent = key === "idle" ? "Between songs." : "Spotify is offline here.";
      }
    }
    if (visible && !document.hidden) timer = window.setTimeout(update, 15000);
  };
  new window.IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }, {rootMargin: "320px"}).observe(section);
  document.addEventListener("visibilitychange", update);
}
setupLately();
