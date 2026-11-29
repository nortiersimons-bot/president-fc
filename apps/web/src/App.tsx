import { ENGINE_VERSION } from '@president-fc/engine';

export function App() {
  return (
    <main className="shell">
      <header>
        <h1>Président FC</h1>
        <p className="tagline">Le joueur dirige le club. Le staff le fait fonctionner.</p>
      </header>
      <section className="card">
        <h2>Chantier en cours</h2>
        <p>
          Cette version ne contient pas encore de partie jouable. Elle sert à vérifier que
          l’application s’installe et s’ouvre correctement sur votre téléphone.
        </p>
        <p>La première saison jouable arrive au jalon 2.</p>
      </section>
      <footer>Moteur {ENGINE_VERSION}</footer>
    </main>
  );
}
