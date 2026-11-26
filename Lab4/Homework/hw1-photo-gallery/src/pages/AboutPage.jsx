export default function AboutPage() {
  return (
    <article className="prose">
      <h1>About this gallery</h1>
      <p>
        Every view of the gallery is a URL. The category filter and the open photo live in the query string, so a link
        such as <code>/gallery?category=evidence&amp;photoId=p4</code> reopens exactly the same screen after a reload or in
        another tab.
      </p>
      <h2>How it works</h2>
      <ul>
        <li>
          <code>useSearchParams()</code> is the only source of truth: the filtered list and the selected photo are derived
          from it during render.
        </li>
        <li>
          The lightbox is a native <code>&lt;dialog&gt;</code> opened with <code>showModal()</code>, so focus trapping, Esc
          and the backdrop come from the browser.
        </li>
        <li>The lightbox code is loaded on demand with <code>React.lazy</code> and never shifts the layout.</li>
      </ul>
      <h2>Keyboard</h2>
      <dl className="key-list">
        <dt>Tab / Enter</dt>
        <dd>Move between photos and open one</dd>
        <dt>← / →</dt>
        <dd>Previous / next photo inside the lightbox</dd>
        <dt>Esc</dt>
        <dd>Close the lightbox and return to the photo you came from</dd>
      </dl>
    </article>
  );
}
