import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="footer-monogram" aria-hidden="true">
        A <i>&</i> C
      </div>
      <p>Com carinho, Annelise e Carlos</p>
      <div className="footer-links">
        <Link href="/presentes">Lista de presentes</Link>
        <Link href="/admin/login">Área dos noivos</Link>
      </div>
      <small>
        Fotografias editoriais por{" "}
        <a
          href="https://www.pexels.com/photo/elegant-wedding-table-with-candle-and-flowers-29040986/"
          target="_blank"
          rel="noreferrer"
        >
          Jonathan Borba
        </a>
        {" "}no{" "}
        <a
          href="https://www.pexels.com/photo/elegant-wedding-table-setting-with-candles-19986488/"
          target="_blank"
          rel="noreferrer"
        >
          Pexels
        </a>
      </small>
    </footer>
  );
}
