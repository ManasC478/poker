import { WRAPPED_ENTRIES, WRAPPED_YEAR, wrappedSongUrl, wrappedUrl } from "@/lib/wrapped"

/**
 * Serves a player's Wrapped by pulling the HTML from R2 at request time.
 *
 * The song reference is rewritten to the absolute R2 URL (the uploaded HTML
 * may say `music.mp3` or `song.mp3`; the bucket has `song.mp3`), and a close
 * button back to /wrapped is injected if the HTML doesn't have one. Nothing
 * Wrapped-specific is stored in this repo — R2 is the source of truth.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ playerId: string }> },
) {
  const { playerId } = await params
  const entry = WRAPPED_ENTRIES.find(
    (e) => e.playerId === Number(playerId) && e.ready,
  )
  if (!entry) {
    return new Response("No Wrapped for this player yet.", { status: 404 })
  }

  const upstream = await fetch(wrappedUrl(entry), { cache: "no-store" })
  if (!upstream.ok) {
    return new Response("Wrapped not found in storage.", { status: 502 })
  }

  let html = await upstream.text()
  html = html.replaceAll("music.mp3", wrappedSongUrl(entry))
  html = html.replaceAll('"song.mp3"', `"${wrappedSongUrl(entry)}"`)
  html = html.replaceAll("'song.mp3'", `'${wrappedSongUrl(entry)}'`)

  if (!html.includes('class="close"')) {
    const closeButton = `<a href="/wrapped" title="close" onclick="event.stopPropagation()" style="position:absolute;top:34px;left:16px;z-index:10;background:#000;color:#fff;border:2px solid #fff;border-radius:99px;width:42px;height:42px;font-size:22px;font-weight:900;display:flex;align-items:center;justify-content:center;text-decoration:none;cursor:pointer">&times;</a>`
    html = html.replace(/<body[^>]*>/, (m) => `${m}\n${closeButton}`)
  }

  // Browsers block audio autoplay, so music can't start on page load. Make
  // the first tap start the music and stay on the cover slide (restarting
  // its timer) instead of advancing. Also try autoplay anyway — browsers
  // with high media engagement may allow it.
  const tapToStart = `<script>
(function(){
  let started=false;
  try{const p=song.play();if(p)p.then(()=>{started=true}).catch(()=>{})}catch(e){}
  document.addEventListener('pointerup',function(e){
    if(started)return;
    if(e.target.closest('a,button'))return;
    started=true;
    e.stopPropagation();
    startMusic();
    show(0);
  },true);
})();
</script>`
  html = html.replace("</body>", `${tapToStart}</body>`)

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Wrapped-Year": String(WRAPPED_YEAR),
    },
  })
}
