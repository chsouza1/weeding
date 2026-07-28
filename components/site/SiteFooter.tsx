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
        Desenvolvido pelo Noivo{" "}
        <a
          href="https://github.com/chsouza1/"
          target="_blank"
          rel="noreferrer"
        >
          Carlos Henrique
        </a>
      </small>
    </footer>
  );
}
