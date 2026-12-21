/* BRANA – scripts du site
   (Bootstrap gère déjà le menu mobile, le carrousel et l'accordéon.
    Les textes en kreyòl sont dans js/traductions.js) */

document.addEventListener('DOMContentLoaded', function () {

    // Mémoire du navigateur (ne plante pas si elle est indisponible)
    function lire(cle, defaut) {
        try { return localStorage.getItem(cle) || defaut; } catch (e) { return defaut; }
    }

    function ecrire(cle, valeur) {
        try { localStorage.setItem(cle, valeur); } catch (e) { }
    }

    // Retire les accents et les majuscules (pour la recherche)
    function simplifier(texte) {
        return texte.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    }

    const reduireMouvement = window.matchMedia('(prefers-reduced-motion: reduce)').matches;


    // 1. Ombre sous le menu + bouton « Retour en haut »
    const navbar = document.querySelector('.navbar-brana');
    const boutonHaut = document.getElementById('boutonHaut');

    function gererDefilement() {
        navbar.classList.toggle('scrolled', window.scrollY > 50);
        boutonHaut.classList.toggle('visible', window.scrollY > 300);
    }

    window.addEventListener('scroll', gererDefilement);
    gererDefilement();

    boutonHaut.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });


    // 2. Mode clair / sombre
    const boutonTheme = document.getElementById('boutonTheme');

    function appliquerTheme(theme) {
        document.documentElement.setAttribute('data-bs-theme', theme);
        boutonTheme.innerHTML = theme === 'dark'
            ? '<i class="bi bi-sun-fill"></i>'
            : '<i class="bi bi-moon-fill"></i>';
        ecrire('theme', theme);
    }

    appliquerTheme(document.documentElement.getAttribute('data-bs-theme') || 'light');

    boutonTheme.addEventListener('click', function () {
        const actuel = document.documentElement.getAttribute('data-bs-theme');
        appliquerTheme(actuel === 'dark' ? 'light' : 'dark');
    });


    // 3. Bouton Français / Kreyòl
    //    On repère tous les textes de la page qui ont une traduction,
    //    puis on les remplace (ou on remet le français).
    const boutonLangue = document.getElementById('boutonLangue');
    let langue = lire('langue', 'fr');
    const textes = [];
    const champs = [];

    const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let noeud;
    while ((noeud = marcheur.nextNode())) {
        const cle = noeud.nodeValue.replace(/\s+/g, ' ').trim();
        if (TRADUCTIONS[cle]) {
            textes.push({ noeud: noeud, original: noeud.nodeValue, cle: cle });
        }
    }

    document.querySelectorAll('[placeholder]').forEach(function (champ) {
        champs.push({ champ: champ, original: champ.getAttribute('placeholder') });
    });

    // Traduit un texte écrit par le JavaScript (ex : « Envoi en cours… »)
    function t(texte) {
        return langue === 'kr' && TRADUCTIONS[texte] ? TRADUCTIONS[texte] : texte;
    }

    function appliquerLangue(code) {
        langue = code;

        textes.forEach(function (item) {
            if (code === 'kr') {
                const debut = item.original.match(/^\s*/)[0];
                const fin = item.original.match(/\s*$/)[0];
                item.noeud.nodeValue = debut + TRADUCTIONS[item.cle] + fin;
            } else {
                item.noeud.nodeValue = item.original;
            }
        });

        champs.forEach(function (item) {
            const kr = TRADUCTIONS[item.original];
            item.champ.setAttribute('placeholder', code === 'kr' && kr ? kr : item.original);
        });

        document.documentElement.lang = code === 'kr' ? 'ht' : 'fr';
        boutonLangue.textContent = code === 'kr' ? 'FR' : 'KR';
        ecrire('langue', code);
    }

    appliquerLangue(langue);

    boutonLangue.addEventListener('click', function () {
        appliquerLangue(langue === 'fr' ? 'kr' : 'fr');
    });


    // 4. Compteurs animés (page d'accueil)
    const compteurs = document.querySelectorAll('.compteur');

    function animer(element) {
        const cible = parseInt(element.dataset.cible, 10);
        const duree = 1500;
        const depart = performance.now();

        function pas(maintenant) {
            const progres = Math.min((maintenant - depart) / duree, 1);
            element.textContent = Math.round(cible * progres);
            if (progres < 1) requestAnimationFrame(pas);
        }

        requestAnimationFrame(pas);
    }

    if (compteurs.length > 0 && 'IntersectionObserver' in window && !reduireMouvement) {
        const observateur = new IntersectionObserver(function (entrees) {
            entrees.forEach(function (entree) {
                if (entree.isIntersecting) {
                    animer(entree.target);
                    observateur.unobserve(entree.target);
                }
            });
        }, { threshold: 0.5 });

        compteurs.forEach(function (c) {
            c.textContent = '0';
            observateur.observe(c);
        });
    }


    // 5. Photos qui s'agrandissent (fenêtre Bootstrap)
    const photos = document.querySelectorAll('.zoomable, .cadre-img img');

    if (photos.length > 0) {
        const fenetre = document.createElement('div');
        fenetre.className = 'modal fade';
        fenetre.tabIndex = -1;
        fenetre.innerHTML =
            '<div class="modal-dialog modal-dialog-centered modal-lg">' +
                '<div class="modal-content">' +
                    '<div class="modal-header border-0">' +
                        '<button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Fermer"></button>' +
                    '</div>' +
                    '<div class="modal-body pt-0"><img class="img-fluid rounded w-100" src="" alt=""></div>' +
                '</div>' +
            '</div>';
        document.body.appendChild(fenetre);

        const modal = new bootstrap.Modal(fenetre);
        const grandeImage = fenetre.querySelector('img');

        photos.forEach(function (photo) {
            photo.style.cursor = 'zoom-in';
            photo.addEventListener('click', function () {
                grandeImage.src = photo.src;
                grandeImage.alt = photo.alt;
                modal.show();
            });
        });
    }


    // 6. Recherche de produits (page Services)
    const champRecherche = document.getElementById('recherche');

    if (champRecherche) {
        const cartes = document.querySelectorAll('#grilleServices > div');
        const aucunResultat = document.getElementById('aucunResultat');

        champRecherche.addEventListener('input', function () {
            const mot = simplifier(champRecherche.value.trim());
            let trouves = 0;

            cartes.forEach(function (carte) {
                const visible = simplifier(carte.textContent).includes(mot);
                carte.style.display = visible ? '' : 'none';
                if (visible) trouves++;
            });

            aucunResultat.classList.toggle('d-none', trouves > 0);
        });
    }


    // 7. Formulaire de contact : validation, puis envoi par Netlify
    const formulaire = document.querySelector('form[name="contact"]');

    if (formulaire) {
        const regles = {
            nom: function (valeur) { return valeur.trim().length >= 3; },
            email: function (valeur) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeur.trim()); },
            message: function (valeur) { return valeur.trim().length >= 10; }
        };

        function verifier(nomChamp) {
            const champ = formulaire.elements[nomChamp];
            const valide = regles[nomChamp](champ.value);
            champ.classList.toggle('is-invalid', !valide);
            champ.classList.toggle('is-valid', valide);
            return valide;
        }

        Object.keys(regles).forEach(function (nomChamp) {
            formulaire.elements[nomChamp].addEventListener('blur', function () {
                verifier(nomChamp);
            });
        });

        formulaire.addEventListener('submit', function (evenement) {
            let toutEstValide = true;

            Object.keys(regles).forEach(function (nomChamp) {
                if (!verifier(nomChamp)) toutEstValide = false;
            });

            if (!toutEstValide) {
                evenement.preventDefault();
                return;
            }

            const bouton = formulaire.querySelector('button[type="submit"]');
            bouton.disabled = true;
            bouton.textContent = t('Envoi en cours…');
        });
    }
});
