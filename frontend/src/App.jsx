import { useState } from 'react';

// URL de l'endpoint FastAPI chargé de résoudre l'équation du second degré
const API_URL = 'http://localhost:8000/api/resoudre';

/**
 * Formate l'équation ax² + bx + c = 0 de manière lisible :
 * - masque les termes nuls (b = 0 ou c = 0) pour éviter "+ 0x" ou "+ 0"
 * - gère les signes "+" / "-" et omet le coefficient "1" devant x² ou x
 *
 * @param {number} aVal - Coefficient du terme en x² (doit être non nul)
 * @param {number} bVal - Coefficient du terme en x
 * @param {number} cVal - Terme constant
 * @returns {string} Équation formatée (ex. "x² - 3x + 2 = 0")
 */
function formatEquation(aVal, bVal, cVal) {
  const formatSignedTerm = (coef, suffix, isFirst) => {
    // Ignore les termes nuls afin de ne pas afficher "+ 0x" ou "+ 0"
    if (coef === 0) {
      return '';
    }

    const absVal = Math.abs(coef);
    // Pas de signe "+" devant le tout premier terme s'il est positif
    const sign = coef < 0 ? ' - ' : isFirst ? '' : ' + ';
    // N'affiche pas "1" devant une variable (ex. "x²" plutôt que "1x²")
    const coeffText = suffix && absVal === 1 ? '' : absVal;
    return `${sign}${coeffText}${suffix}`;
  };

  return `${formatSignedTerm(aVal, 'x²', true)}${formatSignedTerm(bVal, 'x', false)}${formatSignedTerm(cVal, '', false)} = 0`;
}

/**
 * Formate l'ensemble des solutions réelles triées par ordre croissant.
 *
 * @param {number[]} roots - Liste des racines renvoyées par l'API
 * @returns {string} Chaîne formatée (ex. "S = { 1 ; 2 }", "S = { 1 }" ou "S = {}")
 */
function formatRoots(roots) {
  if (!Array.isArray(roots) || roots.length === 0) {
    return 'S = {}';
  }

  // Copie du tableau avant tri pour ne pas muter la donnée d'origine
  const sortedRoots = [...roots].sort((x, y) => x - y);

  if (sortedRoots.length === 1) {
    return `S = { ${sortedRoots[0]} }`;
  }

  return `S = { ${sortedRoots[0]} ; ${sortedRoots[1]} }`;
}

/**
 * Retourne les classes Tailwind du badge de statut selon le signe du discriminant Δ.
 *
 * @param {number} delta - Valeur du discriminant (b² - 4ac)
 * @returns {string} Classes CSS utilitaires Tailwind
 */
function getStatusBadgeClass(delta) {
  if (delta > 0) {
    return 'rounded-full border border-emerald-500/35 bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-300';
  }
  if (delta === 0) {
    return 'rounded-full border border-amber-500/35 bg-amber-950/60 px-3 py-1 text-xs font-medium text-amber-300';
  }
  return 'rounded-full border border-rose-500/35 bg-rose-950/60 px-3 py-1 text-xs font-medium text-rose-200';
}

/**
 * Composant principal : formulaire de saisie des coefficients (a, b, c),
 * appel à l'API FastAPI et affichage du discriminant et des racines.
 */
function App() {
  // États des champs de saisie (initialisés à '' pour afficher les placeholders)
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [c, setC] = useState('');

  // États d'affichage du résultat, des erreurs et du chargement réseau
  const [submittedEquation, setSubmittedEquation] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Valide les entrées côté client puis envoie la requête POST au backend FastAPI
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResult(null);

    const parsedA = Number(a);
    const parsedB = Number(b);
    const parsedC = Number(c);

    // Vérifie que tous les champs sont renseignés et contiennent des entiers
    if (
      a.trim() === '' ||
      b.trim() === '' ||
      c.trim() === '' ||
      !Number.isInteger(parsedA) ||
      !Number.isInteger(parsedB) ||
      !Number.isInteger(parsedC)
    ) {
      setError('Veuillez saisir uniquement des nombres entiers pour a, b et c.');
      return;
    }

    // Une équation du second degré exige a ≠ 0
    if (parsedA === 0) {
      setError("Le coefficient 'a' doit être différent de 0 pour une équation du second degré.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ a: parsedA, b: parsedB, c: parsedC }),
      });

      const data = await response.json();

      // Extrait le message d'erreur FastAPI (chaîne ou liste de validation Pydantic)
      if (!response.ok) {
        const detail = Array.isArray(data.detail)
          ? data.detail[0]?.msg
          : data.detail;
        throw new Error(detail || 'Erreur lors de la résolution.');
      }

      setSubmittedEquation(formatEquation(parsedA, parsedB, parsedC));
      setResult(data);
    } catch (err) {
      setError(
        err.message === 'Failed to fetch'
          ? 'Impossible de joindre le backend FastAPI sur http://localhost:8000.'
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  // Réinitialise le formulaire et efface les messages/résultats précédents
  const handleClear = () => {
    setA('');
    setB('');
    setC('');
    setSubmittedEquation('');
    setResult(null);
    setError('');
  };

  return (
    <div className="min-h-screen bg-[#070908] text-zinc-100 flex items-center justify-center p-4 sm:p-6">
      <main className="w-full max-w-xl rounded-2xl border border-zinc-800 bg-[#0d110f] p-6 sm:p-8 shadow-2xl">
        {/* En-tête de la carte : contexte mathématique et consignes */}
        <header className="border-b border-zinc-800/90 pb-6">
          <div className="flex items-center justify-between gap-3 mb-4">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              TP Calculette
            </span>
            <span className="font-mono text-xs sm:text-sm text-zinc-400">
              ax² + bx + c = 0
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Calculette du Second Degré
          </h1>
          <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
            Entrez trois coefficients entiers (a ≠ 0) pour calculer le discriminant et les racines réelles.
          </p>
        </header>

        {/* Formulaire de saisie des coefficients a, b et c */}
        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            {/* Champ coefficient a */}
            <div className="rounded-xl border border-zinc-800 bg-[#111614] p-3.5 focus-within:border-emerald-500/60 transition">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="coef-a" className="font-medium text-zinc-300">
                  Coef. <span className="font-bold text-emerald-400">a</span>
                </label>
                <span className="font-mono text-zinc-500">≠ 0</span>
              </div>
              <input
                id="coef-a"
                type="number"
                step="1"
                value={a}
                onChange={(e) => setA(e.target.value)}
                placeholder="ex: 1"
                className="w-full bg-transparent text-xl font-bold text-white placeholder:text-zinc-600 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <p className="mt-1.5 text-xs text-zinc-500">terme en x²</p>
            </div>

            {/* Champ coefficient b */}
            <div className="rounded-xl border border-zinc-800 bg-[#111614] p-3.5 focus-within:border-emerald-500/60 transition">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="coef-b" className="font-medium text-zinc-300">
                  Coef. <span className="font-bold text-emerald-400">b</span>
                </label>
              </div>
              <input
                id="coef-b"
                type="number"
                step="1"
                value={b}
                onChange={(e) => setB(e.target.value)}
                placeholder="ex: -3"
                className="w-full bg-transparent text-xl font-bold text-white placeholder:text-zinc-600 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <p className="mt-1.5 text-xs text-zinc-500">terme en x</p>
            </div>

            {/* Champ coefficient c */}
            <div className="rounded-xl border border-zinc-800 bg-[#111614] p-3.5 focus-within:border-emerald-500/60 transition">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="coef-c" className="font-medium text-zinc-300">
                  Coef. <span className="font-bold text-emerald-400">c</span>
                </label>
              </div>
              <input
                id="coef-c"
                type="number"
                step="1"
                value={c}
                onChange={(e) => setC(e.target.value)}
                placeholder="ex: 2"
                className="w-full bg-transparent text-xl font-bold text-white placeholder:text-zinc-600 focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <p className="mt-1.5 text-xs text-zinc-500">constante</p>
            </div>
          </div>

          {/* Boutons d'action : soumission et réinitialisation */}
          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={loading}
              className="flex-1 rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-zinc-950 shadow-lg shadow-emerald-500/20 hover:bg-emerald-300 disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer"
            >
              {loading ? 'Calcul en cours...' : "Résoudre l'équation"}
            </button>

            <button
              type="button"
              onClick={handleClear}
              className="rounded-xl border border-zinc-700/80 bg-zinc-800/70 px-5 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition cursor-pointer"
            >
              Effacer
            </button>
          </div>
        </form>

        {/* Zone d'alerte accessible en cas d'erreur de saisie ou d'API */}
        {error && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-rose-500/40 bg-rose-950/50 px-4 py-3 text-sm text-rose-200"
          >
            {error}
          </div>
        )}

        {/* Carte de résultats affichée une fois le calcul reçu */}
        {result && (
          <section
            aria-live="polite"
            className="mt-6 rounded-xl border border-zinc-800 bg-[#111614] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-3 border-b border-zinc-800/90 px-4 py-3">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                Équation
              </span>
              <span className="font-mono text-sm sm:text-base font-semibold text-white">
                {submittedEquation}
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs text-zinc-400">Discriminant</p>
                  <p className="mt-0.5 font-mono text-lg font-bold text-white">
                    Δ = <span className="text-emerald-400">{result.delta}</span>
                  </p>
                </div>

                <span className={getStatusBadgeClass(result.delta)}>
                  {result.status}
                </span>
              </div>

              <div className="border-l-2 border-zinc-700 pl-3 py-0.5 text-sm text-zinc-300">
                {result.message}
              </div>

              <div className="flex items-center justify-between border-t border-zinc-800/90 pt-3">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                  Ensemble solution
                </span>
                <span className="font-mono text-base font-bold text-emerald-400">
                  {formatRoots(result.roots)}
                </span>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;