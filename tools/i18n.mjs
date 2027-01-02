// Genera las versiones en inglés y catalán de la portada a partir de la
// castellana, para que estructura, datos estructurados y SVG sean idénticos
// y solo cambie el texto.
//
//   node tools/i18n.mjs
//
// Hay que ejecutarlo despues de CADA cambio en docs/index.html. Si un texto
// castellano cambia, su entrada deja de casar y el script lo avisa como
// "reemplazos no encontrados": hay que actualizar esa entrada en las dos tablas.

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOCS = path.join(ROOT, "docs");
const SRC = path.join(DOCS, "index.html");
const src = fs.readFileSync(SRC, "utf8").replace(/\r\n/g, "\n");

// Rutas relativas: las páginas traducidas viven en /en/ y /ca/
const paths = [
  ['href="favicon.ico"', 'href="../favicon.ico"'],
  ['href="favicon.svg"', 'href="../favicon.svg"'],
  ['href="img/icon-192.png"', 'href="../img/icon-192.png"'],
  ['href="img/apple-touch-icon.png"', 'href="../img/apple-touch-icon.png"'],
  ['href="site.webmanifest"', 'href="../site.webmanifest"'],
  ['href="styles.css"', 'href="../styles.css"'],
  ['src="main.js"', 'src="../main.js"'],
  ['href="aviso-legal.html"', 'href="../aviso-legal.html"'],
  ['href="privacidad.html"', 'href="../privacidad.html"'],
  ['href="privacidad.html#cookies"', 'href="../privacidad.html#cookies"'],
];

const hreflang = `    <link rel="alternate" hreflang="es" href="https://xamsav.es/">
    <link rel="alternate" hreflang="en" href="https://xamsav.es/en/">
    <link rel="alternate" hreflang="ca" href="https://xamsav.es/ca/">
    <link rel="alternate" hreflang="x-default" href="https://xamsav.es/">
`;

function langNav(current) {
  const item = (code, href, label) =>
    `                    <a href="${href}" hreflang="${code}" lang="${code}"${code === current ? ' aria-current="true"' : ""}>${label}</a>`;
  return `                <li class="lang">
${item("es", "/", "ES")}
${item("en", "/en/", "EN")}
${item("ca", "/ca/", "CA")}
                </li>
`;
}

const EN = [
  // --- head ---
  ['<html lang="es-ES">', '<html lang="en">'],
  ['<link rel="canonical" href="https://xamsav.es/">', '<link rel="canonical" href="https://xamsav.es/en/">'],
  ['<meta property="og:locale" content="es_ES">', '<meta property="og:locale" content="en_GB">\n    <meta property="og:locale:alternate" content="es_ES">\n    <meta property="og:locale:alternate" content="ca_ES">'],
  ['<meta property="og:url" content="https://xamsav.es/">', '<meta property="og:url" content="https://xamsav.es/en/">'],
  ["Juegos indie hechos con Unity y trabajos de programación para otros proyectos. Desde Vic, Barcelona.", "Indie games made with Unity and programming work for other projects. From Vic, Barcelona."],

  // --- JSON-LD ---
  ['"Desarrollo de videojuegos",', '"Game development",'],
  ['\n                    "Backend para videojuegos",', '\n                    "Game backend",'],
  ['"Optimización de videojuegos",', '"Game optimisation",'],
  ['"QA y testing de videojuegos",', '"Game QA and testing",'],
  ['"Desarrollo de juegos para Android",', '"Android game development",'],
  ['"Desarrollo de juegos para Windows"', '"Windows game development"'],
  ['"name": "Programación de videojuegos en Unity", "description": "Gameplay, sistemas, UI y builds para Android y Windows en proyectos Unity."', '"name": "Unity game programming", "description": "Gameplay, systems, UI and Android and Windows builds for Unity projects."'],
  ['"name": "Backend para videojuegos", "description": "APIs, bases de datos y sistemas online: autenticación, perfiles de jugador, inventario y estadísticas."', '"name": "Game backend", "description": "APIs, databases and online systems: authentication, player profiles, inventory and stats."'],
  ['"name": "Optimización de juegos Unity", "description": "Profiling de CPU, GPU y memoria, tiempos de carga y rendimiento en móvil con métricas de antes y después."', '"name": "Unity game optimisation", "description": "CPU, GPU and memory profiling, load times and mobile performance, with before-and-after metrics."'],
  ['"name": "QA y corrección de bugs", "description": "Planes de prueba, pruebas de regresión y corrección de errores en proyectos Unity existentes."', '"name": "QA and bug fixing", "description": "Test plans, regression testing and bug fixing on existing Unity projects."'],
  ['"inLanguage": "es-ES"', '"inLanguage": "en"'],
  ['"@id": "https://xamsav.es/#webpage",\n                "url": "https://xamsav.es/",', '"@id": "https://xamsav.es/en/#webpage",\n                "url": "https://xamsav.es/en/",'],
  ['"@id": "https://xamsav.es/#faq"', '"@id": "https://xamsav.es/en/#faq"'],
  ["Un gnomo travieso se cuela de noche en una aldea de juguete para robar huevos de Pascua: esconderse, disfrazarse y distraer a los guardias.", "A mischievous gnome sneaks into a toy village at night to steal Easter eggs: hide, wear a disguise and distract the guards."],
  ["Maniquí riggeado con 6 armas de ciencia ficción y 85 animaciones en FBX: apuntar, disparar, recargar, esquivar y cuerpo a cuerpo.", "Rigged mannequin with 6 sci-fi weapons and 85 FBX animations: aim, shoot, reload, dodge and melee."],
  ["Maniquí riggeado con 8 armas cuerpo a cuerpo y 79 animaciones en FBX para prototipar combate en Unity.", "Rigged mannequin with 8 melee weapons and 79 FBX animations for prototyping combat in Unity."],

  // --- FAQ (aparece en JSON-LD y en la sección) ---
  ["¿Quién está detrás de XamSav?", "Who is behind XamSav?"],
  ["¿Qué trabajos haces para otros proyectos?", "What kind of work do you do on other projects?"],
  ["Programación de gameplay y sistemas en Unity para Android y Windows, backend para juegos (APIs, bases de datos y sistemas online), optimización de rendimiento, QA y corrección de bugs.", "Gameplay and systems programming in Unity for Android and Windows, game backend (APIs, databases and online systems), performance optimisation, QA and bug fixing."],
  ["¿Trabajas en remoto?", "Do you work remotely?"],
  ["Sí. Estoy en Vic (Osona), a una hora de Barcelona, y trabajo en remoto con estudios y desarrolladores de España y Europa.", "Yes. I am based in Vic (Osona), an hour from Barcelona, and I work remotely with studios and developers across Spain and Europe."],
  ["¿Puedes entrar en un proyecto Unity que ya está empezado?", "Can you join a Unity project that is already under way?"],
  ["Sí. Reviso el código y el estado del proyecto, detecto los problemas y corrijo errores o completo funcionalidades sin necesidad de rehacerlo desde cero.", "Yes. I review the code and the state of the project, find the problems and fix bugs or finish features without rebuilding it from scratch."],
  ["¿Cómo optimizas un juego hecho en Unity?", "How do you optimise a Unity game?"],
  ["Primero mido con herramientas como Unity Profiler y Frame Debugger para encontrar los cuellos de botella de CPU, GPU, memoria o tiempos de carga. Después aplico los cambios y entrego métricas de antes y después.", "First I measure with tools such as the Unity Profiler and Frame Debugger to find the CPU, GPU, memory or load-time bottlenecks. Then I make the changes and hand over before-and-after metrics."],
  ["¿Cuánto cuesta un encargo?", "How much does a job cost?"],
  ["Depende del alcance del trabajo. Cuéntame qué necesitas en hola@xamsav.es y te preparo un presupuesto sin compromiso.", "It depends on the scope of the work. Tell me what you need at hola@xamsav.es and I will put together a quote, no strings attached."],
  ['Depende del alcance del trabajo. Cuéntame qué necesitas en <a href="mailto:hola@xamsav.es" style="color:var(--accent)">hola@xamsav.es</a> y te preparo un presupuesto sin compromiso.', 'It depends on the scope of the work. Tell me what you need at <a href="mailto:hola@xamsav.es" style="color:var(--accent)">hola@xamsav.es</a> and I will put together a quote, no strings attached.'],

  // --- navegación y accesibilidad ---
  [">Saltar al contenido<", ">Skip to content<"],
  ['aria-label="Principal"', 'aria-label="Main"'],
  ['aria-label="XamSav, inicio"', 'aria-label="XamSav, home"'],
  ['aria-label="Abrir menú"', 'aria-label="Open menu"'],
  ['href="#juegos">Juegos<', 'href="#juegos">Games<'],
  ['href="#servicios">Trabajo para ti<', 'href="#servicios">Work for you<'],
  ['href="#sobre-mi">Sobre mí<', 'href="#sobre-mi">About me<'],
  ['href="#contacto">Hablemos<', 'href="#contacto">Let\u2019s talk<'],

  // --- hero ---
  ["Soy <strong>Samuel Viguera</strong> y publico mis juegos como <strong>XamSav</strong>.\n                        Diseño, programo y lanzo proyectos propios en Unity, y con esa misma experiencia\n                        echo una mano en juegos de otros: gameplay, backend, optimización y caza de bugs.", "I am <strong>Samuel Viguera</strong> and I publish my games as <strong>XamSav</strong>.\n                        I design, code and ship my own Unity projects, and I bring that same experience\n                        to other people's games: gameplay, backend, optimisation and bug hunting."],
  ['href="#juegos">Jugar a mis juegos<', 'href="#juegos">Play my games<'],
  ['href="#servicios">Trabajar conmigo<', 'href="#servicios">Work with me<'],
  ['aria-label="Tecnologías principales"', 'aria-label="Core technologies"'],

  // --- juegos ---
  ['<p class="eyebrow">Mis juegos</p>', '<p class="eyebrow">My games</p>'],
  ["<h2 id=\"juegos-title\">Juegos indie hechos con Unity</h2>", "<h2 id=\"juegos-title\">Indie games made with Unity</h2>"],
  ["<p>Publicados en itch.io y jugables desde el navegador, sin instalar nada.</p>", "<p>Published on itch.io and playable right in the browser, nothing to install.</p>"],
  ['<p class="project-meta">Juego propio · Unity · Jugable en el navegador</p>', '<p class="project-meta">My own game · Unity · Playable in the browser</p>'],
  ["<em>El Grinch conoce a Metal Gear Solid.</em> Un gnomo travieso se cuela de noche\n                                en una aldea de juguete para robar huevos de Pascua: esconderse tras los barriles,\n                                disfrazarse de guardia y distraer a las patrullas con peluches.", "<em>The Grinch meets Metal Gear Solid.</em> A mischievous gnome sneaks into a toy\n                                village at night to steal Easter eggs: hide behind the barrels, dress up as\n                                a guard and distract the patrols with plush toys."],
  ["Es mi proyecto principal y lo sigo desarrollando: partidas de pocos minutos,\n                                sigilo cómico en 3D low-poly y niveles que se amplían con cada actualización.\n                                Español e inglés.", "It is my main project and still in development: runs of a few minutes, comedy\n                                stealth in low-poly 3D and levels that grow with every update.\n                                English and Spanish."],
  ["<li>Sigilo 3D</li>", "<li>3D stealth</li>"],
  ["<li>Comedia</li>", "<li>Comedy</li>"],
  ['<p class="project-meta">Edición post-jam · Unity</p>', '<p class="project-meta">Post-jam edition · Unity</p>'],
  ["<p>Tower defense 2D para navegador sobre una placa base. Partí del juego que hicimos en equipo en la GameDev.tv Game Jam 2025 y lo reconstruí yo solo: nuevas funcionalidades, niveles, balanceo, HUD, tutorial y pulido.</p>", "<p>A 2D browser tower defense set on a motherboard. I started from the game our team built for the GameDev.tv Game Jam 2025 and rebuilt it on my own: new features, levels, balancing, HUD, tutorial and polish.</p>"],
  ["<li>IA de enemigos</li>", "<li>Enemy AI</li>"],
  ['title="Sneaky Gnomes, juego en itch.io"', 'title="Sneaky Gnomes, game on itch.io"'],
  [">Sneaky Gnomes en itch.io<", ">Sneaky Gnomes on itch.io<"],
  ['title="NanoCore: Defense Protocol, juego en itch.io"', 'title="NanoCore: Defense Protocol, game on itch.io"'],
  [">NanoCore: Defense Protocol en itch.io<", ">NanoCore: Defense Protocol on itch.io<"],

  // --- assets ---
  ['<p class="eyebrow">Recursos</p>', '<p class="eyebrow">Resources</p>'],
  ['<h2 id="assets-title">Assets gratis para tus prototipos</h2>', '<h2 id="assets-title">Free assets for your prototypes</h2>'],
  ["El mismo maniquí, pero armado hasta los dientes: 6 armas de ciencia ficción\n                                (pistola, rifle, escopeta, francotirador, cañón rotativo y espada de energía)\n                                y 85 animaciones en FBX.", "The same mannequin, armed to the teeth: 6 sci-fi weapons (pistol, rifle,\n                                shotgun, sniper, minigun and energy sword) and 85 FBX animations."],
  ["Cubre el ciclo completo de un shooter: apuntar, disparar, recargar,\n                                esquivar y rematar cuerpo a cuerpo. Para montar la mecánica antes de\n                                tener los personajes definitivos.", "It covers the full shooter loop: aim, shoot, reload, dodge and finish with\n                                a melee hit. Handy for building the mechanic before the final characters\n                                are ready."],
  ["<li>85 animaciones</li>", "<li>85 animations</li>"],
  ["<li>6 armas</li>", "<li>6 weapons</li>"],
  ["Maniquí riggeado listo para pelear: 8 armas cuerpo a cuerpo y 79 animaciones\n                                a 60 fps en FBX. Sirve para prototipar el combate antes de tener los personajes\n                                definitivos, o como muñeco de entrenamiento, robot o enemigo.", "A rigged mannequin ready to fight: 8 melee weapons and 79 animations at 60 fps\n                                in FBX. Use it to prototype combat before the final characters exist, or as\n                                a training dummy, robot or enemy."],
  ["Esqueleto de 65 huesos con nombres de Mixamo y animaciones en el sitio, para que\n                                el movimiento lo lleves desde código. Incluye un README con el montaje en Unity:\n                                posición de las armas, velocidades y momentos de impacto.", "A 65-bone skeleton with Mixamo naming and in-place animations, so movement stays\n                                in your code. It ships with a README covering the Unity setup: weapon placement,\n                                speeds and impact timings."],
  ["<li>79 animaciones</li>", "<li>79 animations</li>"],
  ["<li>8 armas</li>", "<li>8 weapons</li>"],
  ["<li>16 estelas de corte</li>", "<li>16 slash trails</li>"],
  ['title="Sci-Fi Mannequin, asset pack en itch.io"', 'title="Sci-Fi Mannequin, asset pack on itch.io"'],
  [">Sci-Fi Mannequin en itch.io<", ">Sci-Fi Mannequin on itch.io<"],
  ['title="Combat Mannequin, asset pack en itch.io"', 'title="Combat Mannequin, asset pack on itch.io"'],
  [">Combat Mannequin en itch.io<", ">Combat Mannequin on itch.io<"],

  // --- servicios ---
  ['<p class="eyebrow">Trabajo para ti</p>', '<p class="eyebrow">Work for you</p>'],
  ['<h2 id="servicios-title">También programo para otros proyectos</h2>', '<h2 id="servicios-title">I also code for other people\u2019s projects</h2>'],
  ["Si estás haciendo un juego y te falta tiempo o te has atascado en algo técnico,\n                        puedo entrar en la fase que haga falta: desde un prototipo hasta un juego ya\n                        publicado que hay que arreglar o acelerar.", "If you are making a game and you are short on time or stuck on something technical,\n                        I can step in at whatever stage you need: from a prototype to a released game that\n                        needs fixing or speeding up."],
  ["<h3>Programación en Unity</h3>", "<h3>Unity programming</h3>"],
  ["<p>Gameplay, sistemas, UI e integración de assets para Android y Windows, hasta dejar la build lista para publicar.</p>", "<p>Gameplay, systems, UI and asset integration for Android and Windows, right through to a build ready to ship.</p>"],
  ["<h3>Backend para videojuegos</h3>", "<h3>Game backend</h3>"],
  ["<p>APIs, bases de datos y sistemas online: autenticación, perfiles de jugador, inventario, estadísticas y guardado en la nube.</p>", "<p>APIs, databases and online systems: authentication, player profiles, inventory, stats and cloud saves.</p>"],
  ["<h3>Optimización</h3>", "<h3>Optimisation</h3>"],
  ["<p>Profiling de CPU, GPU y memoria, tiempos de carga y rendimiento en móvil. Siempre con métricas de antes y después.</p>", "<p>CPU, GPU and memory profiling, load times and mobile performance. Always with before-and-after metrics.</p>"],
  ["<h3>QA y testing</h3>", "<h3>QA and testing</h3>"],
  ["<p>Planes de prueba, pruebas de regresión y reportes de errores claros y reproducibles para que puedas arreglarlos rápido.</p>", "<p>Test plans, regression testing and clear, reproducible bug reports so you can fix them fast.</p>"],
  ["<h3>Corrección de bugs</h3>", "<h3>Bug fixing</h3>"],
  ["<p>Entro en proyectos Unity existentes para corregir errores, resolver bloqueos técnicos y dejar el código en un estado mantenible.</p>", "<p>I join existing Unity projects to fix bugs, clear technical blockers and leave the code in a maintainable state.</p>"],
  ["<h3>Mantenimiento</h3>", "<h3>Maintenance</h3>"],
  ["<p>Actualizaciones de versión de Unity y SDKs, soporte después del lanzamiento y mejoras continuas.</p>", "<p>Unity and SDK version upgrades, post-launch support and continuous improvements.</p>"],
  ['<h3 class="subhead reveal">Cómo trabajo</h3>', '<h3 class="subhead reveal">How I work</h3>'],
  ["<h4>Problema</h4>", "<h4>Problem</h4>"],
  ["<p>Me cuentas qué necesitas, en qué estado está el proyecto y qué plazos tienes.</p>", "<p>You tell me what you need, where the project stands and what deadlines you have.</p>"],
  ["<h4>Análisis</h4>", "<h4>Analysis</h4>"],
  ["<p>Reviso el código, mido y busco la causa real antes de proponer cambios.</p>", "<p>I read the code, measure and look for the real cause before proposing changes.</p>"],
  ["<h4>Solución</h4>", "<h4>Solution</h4>"],
  ["<p>Lo implemento con código limpio y desacoplado, integrado en tu forma de trabajar.</p>", "<p>I implement it with clean, decoupled code that fits the way you already work.</p>"],
  ["<h4>Resultado</h4>", "<h4>Result</h4>"],
  ["<p>Te entrego el trabajo documentado y verificado, con métricas cuando tienen sentido.</p>", "<p>I hand the work over documented and verified, with metrics where they make sense.</p>"],

  // --- sobre mí ---
  ['<p class="eyebrow">Sobre mí</p>', '<p class="eyebrow">About me</p>'],
  ["Empecé a programar a los 18 años con la idea fija de hacer videojuegos,\n                        y desde entonces no he parado de aprender tecnologías nuevas.", "I started programming at 18 with one fixed idea: to make games. I have not\n                        stopped learning new technologies since."],
  ["Hoy trabajo en mis propios juegos y, en paralelo, programo para proyectos de otros.\n                        Las dos cosas se retroalimentan: los encargos me enseñan cómo se producen juegos\n                        de verdad, y mis proyectos me obligan a cuidar el rendimiento, la calidad y, sobre\n                        todo, a terminar lo que empiezo.", "Today I work on my own games and, alongside them, code for other people's projects.\n                        The two feed each other: client work teaches me how games really get made, and my own\n                        projects force me to care about performance, quality and, above all, finishing what\n                        I start."],
  ["Trabajo en remoto desde Vic y puedo verte en persona en el área de Barcelona.", "I work remotely from Vic and can meet in person around Barcelona."],
  ["<h3>Stack técnico</h3>", "<h3>Tech stack</h3>"],
  ["<strong>Desde Vic, para todas partes</strong>", "<strong>Based in Vic, working anywhere</strong>"],
  ["<span>A una hora de Barcelona y acostumbrado a trabajar en remoto con gente de España y Europa.</span>", "<span>An hour from Barcelona and used to working remotely with people across Spain and Europe.</span>"],
  ["<strong>Juegos publicados, no solo demos</strong>", "<strong>Released games, not just demos</strong>"],
  ["<span>Mis proyectos están online y se pueden jugar. Lo que ves aquí es código que ha llegado a manos de jugadores.</span>", "<span>My projects are online and playable. What you see here is code that reached real players.</span>"],
  ["<strong>Herramientas propias reutilizables</strong>", "<strong>Reusable in-house tools</strong>"],
  ["<span>Módulos de guardado, autenticación, inventario, analytics, logging y utilidades de editor que acelero proyecto tras proyecto.</span>", "<span>Save systems, authentication, inventory, analytics, logging and editor utilities that speed up one project after another.</span>"],
  ["<strong>Reglas claras desde el principio</strong>", "<strong>Clear rules from the start</strong>"],
  ["<span>Antes de empezar dejamos por escrito qué te llevas tú y qué herramientas reutilizables siguen siendo mías. Sin letra pequeña.</span>", "<span>Before we start we put in writing what you take away and which reusable tools stay mine. No small print.</span>"],

  // --- FAQ sección ---
  ['<p class="eyebrow">Preguntas frecuentes</p>', '<p class="eyebrow">FAQ</p>'],
  ['<h2 id="preguntas-title">Preguntas frecuentes</h2>', '<h2 id="preguntas-title">Frequently asked questions</h2>'],

  // --- contacto ---
  ['<p class="eyebrow">Contacto</p>', '<p class="eyebrow">Contact</p>'],
  ['<h2 id="contacto-title">¿Hablamos de tu juego?</h2>', '<h2 id="contacto-title">Shall we talk about your game?</h2>'],
  ["Cuéntame en qué punto estás y qué necesitas. Te respondo con una propuesta\n                        concreta, sin compromiso.", "Tell me where you are and what you need. I will come back with a concrete\n                        proposal, no strings attached."],
  ["subject=Proyecto%20para%20XamSav", "subject=Project%20for%20XamSav"],
  ['aria-label="Redes sociales"', 'aria-label="Social links"'],
  ['aria-label="XamSav en itch.io"', 'aria-label="XamSav on itch.io"'],
  ['aria-label="XamSav en X"', 'aria-label="XamSav on X"'],
  ['aria-label="XamSav en Instagram"', 'aria-label="XamSav on Instagram"'],
  ['aria-label="XamSav en TikTok"', 'aria-label="XamSav on TikTok"'],
  ['aria-label="XamSav en GitHub"', 'aria-label="XamSav on GitHub"'],

  // --- footer y cookies ---
  ['aria-label="XamSav, volver arriba"', 'aria-label="XamSav, back to top"'],
  [">Aviso legal<", ">Legal notice (ES)<"],
  [">Privacidad y cookies<", ">Privacy and cookies (ES)<"],
  [">Configurar cookies<", ">Cookie settings<"],
  ['aria-label="Preferencias de cookies"', 'aria-label="Cookie preferences"'],
  ["Uso cookies de analítica (Google Analytics) solo si las aceptas, para saber cómo se usa la web.\n            Más información en", "I use analytics cookies (Google Analytics) only if you accept them, to see how the site is used.\n            More in"],
  [">mi política de cookies<", ">my cookie policy (in Spanish)<"],
  [">Aceptar<", ">Accept<"],
  [">Rechazar<", ">Reject<"],
];

const CA = [
  // --- head ---
  ['<html lang="es-ES">', '<html lang="ca">'],
  ['<link rel="canonical" href="https://xamsav.es/">', '<link rel="canonical" href="https://xamsav.es/ca/">'],
  ['<meta property="og:locale" content="es_ES">', '<meta property="og:locale" content="ca_ES">\n    <meta property="og:locale:alternate" content="es_ES">\n    <meta property="og:locale:alternate" content="en_GB">'],
  ['<meta property="og:url" content="https://xamsav.es/">', '<meta property="og:url" content="https://xamsav.es/ca/">'],
  ["Juegos indie hechos con Unity y trabajos de programación para otros proyectos. Desde Vic, Barcelona.", "Jocs indie fets amb Unity i feines de programació per a projectes d'altri. Des de Vic, Barcelona."],

  // --- JSON-LD ---
  ['"Desarrollo de videojuegos",', '"Desenvolupament de videojocs",'],
  ['\n                    "Backend para videojuegos",', '\n                    "Backend per a videojocs",'],
  ['"Optimización de videojuegos",', '"Optimització de videojocs",'],
  ['"QA y testing de videojuegos",', '"QA i testing de videojocs",'],
  ['"Desarrollo de juegos para Android",', '"Desenvolupament de jocs per a Android",'],
  ['"Desarrollo de juegos para Windows"', '"Desenvolupament de jocs per a Windows"'],
  ['"name": "Programación de videojuegos en Unity", "description": "Gameplay, sistemas, UI y builds para Android y Windows en proyectos Unity."', '"name": "Programació de videojocs amb Unity", "description": "Gameplay, sistemes, UI i builds per a Android i Windows en projectes Unity."'],
  ['"name": "Backend para videojuegos", "description": "APIs, bases de datos y sistemas online: autenticación, perfiles de jugador, inventario y estadísticas."', '"name": "Backend per a videojocs", "description": "APIs, bases de dades i sistemes en línia: autenticació, perfils de jugador, inventari i estadístiques."'],
  ['"name": "Optimización de juegos Unity", "description": "Profiling de CPU, GPU y memoria, tiempos de carga y rendimiento en móvil con métricas de antes y después."', '"name": "Optimització de jocs Unity", "description": "Profiling de CPU, GPU i memòria, temps de càrrega i rendiment al mòbil amb mètriques d\'abans i després."'],
  ['"name": "QA y corrección de bugs", "description": "Planes de prueba, pruebas de regresión y corrección de errores en proyectos Unity existentes."', '"name": "QA i correcció d\'errors", "description": "Plans de prova, proves de regressió i correcció d\'errors en projectes Unity existents."'],
  ['"inLanguage": "es-ES"', '"inLanguage": "ca"'],
  ['"@id": "https://xamsav.es/#webpage",\n                "url": "https://xamsav.es/",', '"@id": "https://xamsav.es/ca/#webpage",\n                "url": "https://xamsav.es/ca/",'],
  ['"@id": "https://xamsav.es/#faq"', '"@id": "https://xamsav.es/ca/#faq"'],
  ["Un gnomo travieso se cuela de noche en una aldea de juguete para robar huevos de Pascua: esconderse, disfrazarse y distraer a los guardias.", "Un gnom múrri s'escola de nit en un poble de joguina per robar ous de Pasqua: amagar-se, disfressar-se i distreure els guardes."],
  ["Maniquí riggeado con 6 armas de ciencia ficción y 85 animaciones en FBX: apuntar, disparar, recargar, esquivar y cuerpo a cuerpo.", "Maniquí amb rig i 6 armes de ciència-ficció i 85 animacions en FBX: apuntar, disparar, recarregar, esquivar i cos a cos."],
  ["Maniquí riggeado con 8 armas cuerpo a cuerpo y 79 animaciones en FBX para prototipar combate en Unity.", "Maniquí amb rig, 8 armes de cos a cos i 79 animacions en FBX per prototipar combat a Unity."],

  // --- FAQ ---
  ["¿Quién está detrás de XamSav?", "Qui hi ha darrere de XamSav?"],
  ["¿Qué trabajos haces para otros proyectos?", "Quines feines fas per a altres projectes?"],
  ["Programación de gameplay y sistemas en Unity para Android y Windows, backend para juegos (APIs, bases de datos y sistemas online), optimización de rendimiento, QA y corrección de bugs.", "Programació de gameplay i sistemes a Unity per a Android i Windows, backend per a jocs (APIs, bases de dades i sistemes en línia), optimització de rendiment, QA i correcció d'errors."],
  ["¿Trabajas en remoto?", "Treballes en remot?"],
  ["Sí. Estoy en Vic (Osona), a una hora de Barcelona, y trabajo en remoto con estudios y desarrolladores de España y Europa.", "Sí. Soc a Vic (Osona), a una hora de Barcelona, i treballo en remot amb estudis i desenvolupadors d'Espanya i Europa."],
  ["¿Puedes entrar en un proyecto Unity que ya está empezado?", "Pots entrar en un projecte Unity ja començat?"],
  ["Sí. Reviso el código y el estado del proyecto, detecto los problemas y corrijo errores o completo funcionalidades sin necesidad de rehacerlo desde cero.", "Sí. Reviso el codi i l'estat del projecte, detecto els problemes i corregeixo errors o completo funcionalitats sense haver de refer-ho des de zero."],
  ["¿Cómo optimizas un juego hecho en Unity?", "Com optimitzes un joc fet amb Unity?"],
  ["Primero mido con herramientas como Unity Profiler y Frame Debugger para encontrar los cuellos de botella de CPU, GPU, memoria o tiempos de carga. Después aplico los cambios y entrego métricas de antes y después.", "Primer mesuro amb eines com el Unity Profiler i el Frame Debugger per trobar els colls d'ampolla de CPU, GPU, memòria o temps de càrrega. Després aplico els canvis i lliuro mètriques d'abans i després."],
  ["¿Cuánto cuesta un encargo?", "Quant costa un encàrrec?"],
  ["Depende del alcance del trabajo. Cuéntame qué necesitas en hola@xamsav.es y te preparo un presupuesto sin compromiso.", "Depèn de l'abast de la feina. Explica'm què necessites a hola@xamsav.es i et preparo un pressupost sense compromís."],
  ['Depende del alcance del trabajo. Cuéntame qué necesitas en <a href="mailto:hola@xamsav.es" style="color:var(--accent)">hola@xamsav.es</a> y te preparo un presupuesto sin compromiso.', 'Depèn de l\'abast de la feina. Explica\'m què necessites a <a href="mailto:hola@xamsav.es" style="color:var(--accent)">hola@xamsav.es</a> i et preparo un pressupost sense compromís.'],

  // --- navegación ---
  [">Saltar al contenido<", ">Ves al contingut<"],
  ['aria-label="Principal"', 'aria-label="Principal"'],
  ['aria-label="XamSav, inicio"', 'aria-label="XamSav, inici"'],
  ['aria-label="Abrir menú"', 'aria-label="Obrir menú"'],
  ['href="#juegos">Juegos<', 'href="#juegos">Jocs<'],
  ['href="#servicios">Trabajo para ti<', 'href="#servicios">Feina per a tu<'],
  ['href="#sobre-mi">Sobre mí<', 'href="#sobre-mi">Sobre mi<'],
  ['href="#contacto">Hablemos<', 'href="#contacto">Parlem-ne<'],

  // --- hero ---
  ["Soy <strong>Samuel Viguera</strong> y publico mis juegos como <strong>XamSav</strong>.\n                        Diseño, programo y lanzo proyectos propios en Unity, y con esa misma experiencia\n                        echo una mano en juegos de otros: gameplay, backend, optimización y caza de bugs.", "Soc en <strong>Samuel Viguera</strong> i publico els meus jocs com a <strong>XamSav</strong>.\n                        Dissenyo, programo i llanço projectes propis amb Unity, i amb aquesta mateixa experiència\n                        ajudo en jocs d'altri: gameplay, backend, optimització i caça d'errors."],
  ['href="#juegos">Jugar a mis juegos<', 'href="#juegos">Jugar als meus jocs<'],
  ['href="#servicios">Trabajar conmigo<', 'href="#servicios">Treballar amb mi<'],
  ['aria-label="Tecnologías principales"', 'aria-label="Tecnologies principals"'],

  // --- juegos ---
  ['<p class="eyebrow">Mis juegos</p>', '<p class="eyebrow">Els meus jocs</p>'],
  ['<h2 id="juegos-title">Juegos indie hechos con Unity</h2>', '<h2 id="juegos-title">Jocs indie fets amb Unity</h2>'],
  ["<p>Publicados en itch.io y jugables desde el navegador, sin instalar nada.</p>", "<p>Publicats a itch.io i jugables des del navegador, sense instal·lar res.</p>"],
  ['<p class="project-meta">Juego propio · Unity · Jugable en el navegador</p>', '<p class="project-meta">Joc propi · Unity · Jugable al navegador</p>'],
  ["<em>El Grinch conoce a Metal Gear Solid.</em> Un gnomo travieso se cuela de noche\n                                en una aldea de juguete para robar huevos de Pascua: esconderse tras los barriles,\n                                disfrazarse de guardia y distraer a las patrullas con peluches.", "<em>El Grinch es troba amb Metal Gear Solid.</em> Un gnom múrri s'escola de nit\n                                en un poble de joguina per robar ous de Pasqua: amagar-se darrere les bótes,\n                                disfressar-se de guarda i distreure les patrulles amb peluixos."],
  ["Es mi proyecto principal y lo sigo desarrollando: partidas de pocos minutos,\n                                sigilo cómico en 3D low-poly y niveles que se amplían con cada actualización.\n                                Español e inglés.", "És el meu projecte principal i el continuo desenvolupant: partides de pocs minuts,\n                                sigil còmic en 3D low-poly i nivells que creixen a cada actualització.\n                                Castellà i anglès."],
  ["<li>Sigilo 3D</li>", "<li>Sigil 3D</li>"],
  ["<li>Comedia</li>", "<li>Comèdia</li>"],
  ['<p class="project-meta">Edición post-jam · Unity</p>', '<p class="project-meta">Edició post-jam · Unity</p>'],
  ["<p>Tower defense 2D para navegador sobre una placa base. Partí del juego que hicimos en equipo en la GameDev.tv Game Jam 2025 y lo reconstruí yo solo: nuevas funcionalidades, niveles, balanceo, HUD, tutorial y pulido.</p>", "<p>Tower defense 2D per a navegador sobre una placa base. Vaig partir del joc que vam fer en equip a la GameDev.tv Game Jam 2025 i el vaig reconstruir jo sol: noves funcionalitats, nivells, balanceig, HUD, tutorial i poliment.</p>"],
  ["<li>IA de enemigos</li>", "<li>IA d'enemics</li>"],
  ['title="Sneaky Gnomes, juego en itch.io"', 'title="Sneaky Gnomes, joc a itch.io"'],
  [">Sneaky Gnomes en itch.io<", ">Sneaky Gnomes a itch.io<"],
  ['title="NanoCore: Defense Protocol, juego en itch.io"', 'title="NanoCore: Defense Protocol, joc a itch.io"'],
  [">NanoCore: Defense Protocol en itch.io<", ">NanoCore: Defense Protocol a itch.io<"],

  // --- assets ---
  ['<p class="eyebrow">Recursos</p>', '<p class="eyebrow">Recursos</p>'],
  ['<h2 id="assets-title">Assets gratis para tus prototipos</h2>', '<h2 id="assets-title">Assets gratuïts per als teus prototips</h2>'],
  ["El mismo maniquí, pero armado hasta los dientes: 6 armas de ciencia ficción\n                                (pistola, rifle, escopeta, francotirador, cañón rotativo y espada de energía)\n                                y 85 animaciones en FBX.", "El mateix maniquí, però armat fins a les dents: 6 armes de ciència-ficció\n                                (pistola, rifle, escopeta, franctirador, canó rotatiu i espasa d'energia)\n                                i 85 animacions en FBX."],
  ["Cubre el ciclo completo de un shooter: apuntar, disparar, recargar,\n                                esquivar y rematar cuerpo a cuerpo. Para montar la mecánica antes de\n                                tener los personajes definitivos.", "Cobreix el cicle complet d'un shooter: apuntar, disparar, recarregar,\n                                esquivar i rematar cos a cos. Per muntar la mecànica abans de tenir\n                                els personatges definitius."],
  ["<li>85 animaciones</li>", "<li>85 animacions</li>"],
  ["<li>6 armas</li>", "<li>6 armes</li>"],
  ["Maniquí riggeado listo para pelear: 8 armas cuerpo a cuerpo y 79 animaciones\n                                a 60 fps en FBX. Sirve para prototipar el combate antes de tener los personajes\n                                definitivos, o como muñeco de entrenamiento, robot o enemigo.", "Maniquí amb rig a punt per barallar-se: 8 armes de cos a cos i 79 animacions\n                                a 60 fps en FBX. Serveix per prototipar el combat abans de tenir els personatges\n                                definitius, o com a ninot d'entrenament, robot o enemic."],
  ["Esqueleto de 65 huesos con nombres de Mixamo y animaciones en el sitio, para que\n                                el movimiento lo lleves desde código. Incluye un README con el montaje en Unity:\n                                posición de las armas, velocidades y momentos de impacto.", "Esquelet de 65 ossos amb noms de Mixamo i animacions in-place, perquè el moviment\n                                el portis des del codi. Inclou un README amb el muntatge a Unity: posició de les\n                                armes, velocitats i moments d'impacte."],
  ["<li>79 animaciones</li>", "<li>79 animacions</li>"],
  ["<li>8 armas</li>", "<li>8 armes</li>"],
  ["<li>16 estelas de corte</li>", "<li>16 esteles de tall</li>"],
  ['title="Sci-Fi Mannequin, asset pack en itch.io"', 'title="Sci-Fi Mannequin, asset pack a itch.io"'],
  [">Sci-Fi Mannequin en itch.io<", ">Sci-Fi Mannequin a itch.io<"],
  ['title="Combat Mannequin, asset pack en itch.io"', 'title="Combat Mannequin, asset pack a itch.io"'],
  [">Combat Mannequin en itch.io<", ">Combat Mannequin a itch.io<"],

  // --- servicios ---
  ['<p class="eyebrow">Trabajo para ti</p>', '<p class="eyebrow">Feina per a tu</p>'],
  ['<h2 id="servicios-title">También programo para otros proyectos</h2>', '<h2 id="servicios-title">També programo per a projectes d\'altri</h2>'],
  ["Si estás haciendo un juego y te falta tiempo o te has atascado en algo técnico,\n                        puedo entrar en la fase que haga falta: desde un prototipo hasta un juego ya\n                        publicado que hay que arreglar o acelerar.", "Si estàs fent un joc i et falta temps o t'has encallat en alguna cosa tècnica,\n                        puc entrar a la fase que calgui: des d'un prototip fins a un joc ja publicat\n                        que cal arreglar o accelerar."],
  ["<h3>Programación en Unity</h3>", "<h3>Programació amb Unity</h3>"],
  ["<p>Gameplay, sistemas, UI e integración de assets para Android y Windows, hasta dejar la build lista para publicar.</p>", "<p>Gameplay, sistemes, UI i integració d'assets per a Android i Windows, fins a deixar la build a punt per publicar.</p>"],
  ["<h3>Backend para videojuegos</h3>", "<h3>Backend per a videojocs</h3>"],
  ["<p>APIs, bases de datos y sistemas online: autenticación, perfiles de jugador, inventario, estadísticas y guardado en la nube.</p>", "<p>APIs, bases de dades i sistemes en línia: autenticació, perfils de jugador, inventari, estadístiques i desat al núvol.</p>"],
  ["<h3>Optimización</h3>", "<h3>Optimització</h3>"],
  ["<p>Profiling de CPU, GPU y memoria, tiempos de carga y rendimiento en móvil. Siempre con métricas de antes y después.</p>", "<p>Profiling de CPU, GPU i memòria, temps de càrrega i rendiment al mòbil. Sempre amb mètriques d'abans i després.</p>"],
  ["<h3>QA y testing</h3>", "<h3>QA i testing</h3>"],
  ["<p>Planes de prueba, pruebas de regresión y reportes de errores claros y reproducibles para que puedas arreglarlos rápido.</p>", "<p>Plans de prova, proves de regressió i informes d'errors clars i reproduïbles perquè els puguis arreglar de pressa.</p>"],
  ["<h3>Corrección de bugs</h3>", "<h3>Correcció d'errors</h3>"],
  ["<p>Entro en proyectos Unity existentes para corregir errores, resolver bloqueos técnicos y dejar el código en un estado mantenible.</p>", "<p>Entro en projectes Unity existents per corregir errors, resoldre bloquejos tècnics i deixar el codi en un estat mantenible.</p>"],
  ["<h3>Mantenimiento</h3>", "<h3>Manteniment</h3>"],
  ["<p>Actualizaciones de versión de Unity y SDKs, soporte después del lanzamiento y mejoras continuas.</p>", "<p>Actualitzacions de versió d'Unity i SDKs, suport després del llançament i millores contínues.</p>"],
  ['<h3 class="subhead reveal">Cómo trabajo</h3>', '<h3 class="subhead reveal">Com treballo</h3>'],
  ["<h4>Problema</h4>", "<h4>Problema</h4>"],
  ["<p>Me cuentas qué necesitas, en qué estado está el proyecto y qué plazos tienes.</p>", "<p>M'expliques què necessites, en quin estat és el projecte i quins terminis tens.</p>"],
  ["<h4>Análisis</h4>", "<h4>Anàlisi</h4>"],
  ["<p>Reviso el código, mido y busco la causa real antes de proponer cambios.</p>", "<p>Reviso el codi, mesuro i busco la causa real abans de proposar canvis.</p>"],
  ["<h4>Solución</h4>", "<h4>Solució</h4>"],
  ["<p>Lo implemento con código limpio y desacoplado, integrado en tu forma de trabajar.</p>", "<p>Ho implemento amb codi net i desacoblat, integrat en la teva manera de treballar.</p>"],
  ["<h4>Resultado</h4>", "<h4>Resultat</h4>"],
  ["<p>Te entrego el trabajo documentado y verificado, con métricas cuando tienen sentido.</p>", "<p>Et lliuro la feina documentada i verificada, amb mètriques quan tenen sentit.</p>"],

  // --- sobre mí ---
  ['<p class="eyebrow">Sobre mí</p>', '<p class="eyebrow">Sobre mi</p>'],
  ["Empecé a programar a los 18 años con la idea fija de hacer videojuegos,\n                        y desde entonces no he parado de aprender tecnologías nuevas.", "Vaig començar a programar als 18 anys amb la idea fixa de fer videojocs,\n                        i des de llavors no he parat d'aprendre tecnologies noves."],
  ["Hoy trabajo en mis propios juegos y, en paralelo, programo para proyectos de otros.\n                        Las dos cosas se retroalimentan: los encargos me enseñan cómo se producen juegos\n                        de verdad, y mis proyectos me obligan a cuidar el rendimiento, la calidad y, sobre\n                        todo, a terminar lo que empiezo.", "Avui treballo en els meus propis jocs i, en paral·lel, programo per a projectes d'altri.\n                        Les dues coses es retroalimenten: els encàrrecs m'ensenyen com es produeixen jocs de\n                        debò, i els meus projectes m'obliguen a cuidar el rendiment, la qualitat i, sobretot,\n                        a acabar el que començo."],
  ["Trabajo en remoto desde Vic y puedo verte en persona en el área de Barcelona.", "Treballo en remot des de Vic i et puc veure en persona a l'àrea de Barcelona."],
  ["<h3>Stack técnico</h3>", "<h3>Stack tècnic</h3>"],
  ["<strong>Desde Vic, para todas partes</strong>", "<strong>Des de Vic, cap a tot arreu</strong>"],
  ["<span>A una hora de Barcelona y acostumbrado a trabajar en remoto con gente de España y Europa.</span>", "<span>A una hora de Barcelona i acostumat a treballar en remot amb gent d'Espanya i d'Europa.</span>"],
  ["<strong>Juegos publicados, no solo demos</strong>", "<strong>Jocs publicats, no només demos</strong>"],
  ["<span>Mis proyectos están online y se pueden jugar. Lo que ves aquí es código que ha llegado a manos de jugadores.</span>", "<span>Els meus projectes són en línia i es poden jugar. El que veus aquí és codi que ha arribat a mans de jugadors.</span>"],
  ["<strong>Herramientas propias reutilizables</strong>", "<strong>Eines pròpies reutilitzables</strong>"],
  ["<span>Módulos de guardado, autenticación, inventario, analytics, logging y utilidades de editor que acelero proyecto tras proyecto.</span>", "<span>Mòduls de desat, autenticació, inventari, analytics, logging i utilitats d'editor que accelero projecte rere projecte.</span>"],
  ["<strong>Reglas claras desde el principio</strong>", "<strong>Regles clares des del principi</strong>"],
  ["<span>Antes de empezar dejamos por escrito qué te llevas tú y qué herramientas reutilizables siguen siendo mías. Sin letra pequeña.</span>", "<span>Abans de començar deixem per escrit què t'emportes tu i quines eines reutilitzables continuen sent meves. Sense lletra petita.</span>"],

  // --- FAQ sección ---
  ['<p class="eyebrow">Preguntas frecuentes</p>', '<p class="eyebrow">Preguntes freqüents</p>'],
  ['<h2 id="preguntas-title">Preguntas frecuentes</h2>', '<h2 id="preguntas-title">Preguntes freqüents</h2>'],

  // --- contacto ---
  ['<p class="eyebrow">Contacto</p>', '<p class="eyebrow">Contacte</p>'],
  ['<h2 id="contacto-title">¿Hablamos de tu juego?</h2>', '<h2 id="contacto-title">Parlem del teu joc?</h2>'],
  ["Cuéntame en qué punto estás y qué necesitas. Te respondo con una propuesta\n                        concreta, sin compromiso.", "Explica'm en quin punt ets i què necessites. Et responc amb una proposta\n                        concreta, sense compromís."],
  ["subject=Proyecto%20para%20XamSav", "subject=Projecte%20per%20a%20XamSav"],
  ['aria-label="Redes sociales"', 'aria-label="Xarxes socials"'],
  ['aria-label="XamSav en itch.io"', 'aria-label="XamSav a itch.io"'],
  ['aria-label="XamSav en X"', 'aria-label="XamSav a X"'],
  ['aria-label="XamSav en Instagram"', 'aria-label="XamSav a Instagram"'],
  ['aria-label="XamSav en TikTok"', 'aria-label="XamSav a TikTok"'],
  ['aria-label="XamSav en GitHub"', 'aria-label="XamSav a GitHub"'],

  // --- footer y cookies ---
  ['aria-label="XamSav, volver arriba"', 'aria-label="XamSav, tornar amunt"'],
  [">Aviso legal<", ">Avís legal (ES)<"],
  [">Privacidad y cookies<", ">Privacitat i galetes (ES)<"],
  [">Configurar cookies<", ">Configurar galetes<"],
  ['aria-label="Preferencias de cookies"', 'aria-label="Preferències de galetes"'],
  ["Uso cookies de analítica (Google Analytics) solo si las aceptas, para saber cómo se usa la web.\n            Más información en", "Faig servir galetes d'analítica (Google Analytics) només si les acceptes, per saber com s'usa el web.\n            Més informació a"],
  [">mi política de cookies<", ">la meva política de galetes (en castellà)<"],
  [">Aceptar<", ">Acceptar<"],
  [">Rechazar<", ">Rebutjar<"],
];

function build(table, lang, outPath) {
  // La fuente ya lleva hreflang y selector: se quitan y se vuelven a poner por idioma.
  let out = src
    .replace(/ *<link rel="alternate" hreflang="[^"]*"[^>]*>\n/g, "")
    .replace(/ *<li class="lang">[\s\S]*?<\/li>\n/, "");
  const missing = [];

  for (const [from, to] of [...table, ...paths]) {
    if (!out.includes(from)) { missing.push(from.slice(0, 70)); continue; }
    out = out.split(from).join(to);
  }

  // hreflang tras el canonical
  out = out.replace(/(<link rel="canonical"[^>]*>\n)/, "$1" + hreflang);

  // selector de idioma antes de cerrar el menú
  out = out.replace("            </ul>\n        </nav>", langNav(lang) + "            </ul>\n        </nav>");

  fs.writeFileSync(outPath, out, "utf8");

  // Verificación: ninguna cadena original debe quedar
  const leftovers = table.map(([from]) => from).filter((f) => f !== undefined && out.includes(f) && table.find(([a, b]) => a === f)[1] !== f);
  console.log(`\n=== ${lang} -> ${outPath} ===`);
  console.log("reemplazos no encontrados:", missing.length, missing.slice(0, 6));
  console.log("originales que siguen ahí:", leftovers.length, leftovers.map((s) => s.slice(0, 50)));
  console.log("selector de idioma:", (out.match(/class="lang"/g) || []).length, "| hreflang:", (out.match(/rel="alternate"/g) || []).length);
  let jsonOk = true;
  try { JSON.parse(out.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]); console.log("JSON-LD OK"); }
  catch (e) { jsonOk = false; console.log("JSON-LD ROTO:", e.message); }

  // Falla para que CI lo pare: una entrada que ya no casa es un texto sin traducir.
  if (missing.length || leftovers.length || !jsonOk) process.exitCode = 1;
}


// ---------------------------------------------------------------
// Delta: la portada castellana se reposicionó a "Gameplay Programming",
// añadió Joinery, el aviso de IA en los maniquís y el enlace a /free-assets/.
// ---------------------------------------------------------------

const paths2 = [
  ['href="joinery/#demo"', 'href="../joinery/#demo"'],
  ['href="joinery/"', 'href="../joinery/"'],
  ['href="free-assets/"', 'href="../free-assets/"'],
  ['src="img/joinery-catalog.jpg"', 'src="../img/joinery-catalog.jpg"'],
];

const DEN = [
  ["<title>Gameplay Programming en Unity · Vic, Barcelona | XamSav</title>", "<title>Unity gameplay programming · Vic, Barcelona | XamSav</title>"],
  ["Gameplay Programming en Unity desde Vic, Barcelona. Programación de gameplay y sistemas, backend, optimización y QA. Mira mis juegos y cuéntame tu proyecto.", "Unity gameplay programming from Vic, Barcelona. Gameplay and systems code, backend, optimisation and QA. Have a look at my games and tell me about your project."],
  ["XamSav · Gameplay Programming en Unity", "XamSav · Unity gameplay programming"],
  ["XamSav, Gameplay Programming en Unity desde Vic, Barcelona", "XamSav, Unity gameplay programming from Vic, Barcelona"],
  ["Programador de gameplay en Vic (Barcelona). Hago mis propios juegos con Unity y programo en proyectos de otros: gameplay, backend, optimización y QA.", "Gameplay programmer in Vic (Barcelona). I make my own games with Unity and code on other people's projects: gameplay, backend, optimisation and QA."],
  ['"name": "Gameplay Programming en Unity · Vic, Barcelona | XamSav",', '"name": "Unity gameplay programming · Vic, Barcelona | XamSav",'],
  ["XamSav es el nombre con el que publico mis juegos y mi trabajo. Soy Samuel Viguera, programador de gameplay en Vic (Barcelona), especializado en Unity y backend.", "XamSav is the name I publish my games and my work under. I am Samuel Viguera, a gameplay programmer in Vic (Barcelona) specialising in Unity and backend."],
  ['<p class="eyebrow">Gameplay Programming · Vic, Barcelona</p>', '<p class="eyebrow">Gameplay programming · Vic, Barcelona</p>'],
  ["<h1>Programo gameplay en Unity. Y lo <em>termino</em>.</h1>", "<h1>I code gameplay in Unity. And I <em>finish</em> it.</h1>"],
  ['<p>Lo que hago para mis juegos y también te puede servir a ti, publicado en itch.io. <a href="free-assets/" hreflang="en" style="color:var(--accent)">Ver los maniquís en movimiento (en inglés)</a>.</p>', '<p>What I build for my own games and you can use too, published on itch.io. <a href="free-assets/" style="color:var(--accent)">See the mannequins in motion</a>.</p>'],
  ['<p class="project-meta">De pago · Próximamente en la Unity Asset Store</p>', '<p class="project-meta">Paid · Coming soon to the Unity Asset Store</p>'],
  ["<h3>Joinery: construcción modular para Unity 6</h3>", "<h3>Joinery: modular building for Unity 6</h3>"],
  ["Tus jugadores encajan paredes, suelos y techos, y si una pieza no cabe,\n                                la vista previa se pone roja y explica por qué.", "Your players snap walls, floors and ceilings together, and when a piece does not\n                                fit, the preview turns red and explains why."],
  ["Incluye planos, deshacer y rehacer, guardado, derrumbes y controles táctiles,\n                                con todo el código fuente en C#. Ya puedes probar la demo gratis para Windows.", "It comes with blueprints, undo and redo, saving, collapses and touch controls, and\n                                the full C# source. The free Windows demo is available now."],
  ['hreflang="en">Probar la demo<', 'hreflang="en">Try the demo<'],
  ['hreflang="en">Ver Joinery (en inglés)<', 'hreflang="en">See Joinery<'],
  ['alt="Catálogo de construcción de Joinery con cimientos, suelos, paredes y luces"', 'alt="Joinery building catalogue with foundations, floors, walls and lights"'],
  ['<h2 id="sobre-mi-title">Un programador de gameplay de Osona</h2>', '<h2 id="sobre-mi-title">A gameplay programmer from Osona</h2>'],
  ["Samuel Viguera · Gameplay Programming · Vic, Barcelona", "Samuel Viguera · Gameplay programming · Vic, Barcelona"],
];

const DCA = [
  ["<title>Gameplay Programming en Unity · Vic, Barcelona | XamSav</title>", "<title>Gameplay Programming amb Unity · Vic, Barcelona | XamSav</title>"],
  ["Gameplay Programming en Unity desde Vic, Barcelona. Programación de gameplay y sistemas, backend, optimización y QA. Mira mis juegos y cuéntame tu proyecto.", "Gameplay Programming amb Unity des de Vic, Barcelona. Programació de gameplay i sistemes, backend, optimització i QA. Mira els meus jocs i explica'm el teu projecte."],
  ["XamSav · Gameplay Programming en Unity", "XamSav · Gameplay Programming amb Unity"],
  ["XamSav, Gameplay Programming en Unity desde Vic, Barcelona", "XamSav, Gameplay Programming amb Unity des de Vic, Barcelona"],
  ["Programador de gameplay en Vic (Barcelona). Hago mis propios juegos con Unity y programo en proyectos de otros: gameplay, backend, optimización y QA.", "Programador de gameplay a Vic (Barcelona). Faig els meus propis jocs amb Unity i programo en projectes d'altri: gameplay, backend, optimització i QA."],
  ['"name": "Gameplay Programming en Unity · Vic, Barcelona | XamSav",', '"name": "Gameplay Programming amb Unity · Vic, Barcelona | XamSav",'],
  ["XamSav es el nombre con el que publico mis juegos y mi trabajo. Soy Samuel Viguera, programador de gameplay en Vic (Barcelona), especializado en Unity y backend.", "XamSav és el nom amb què publico els meus jocs i la meva feina. Soc en Samuel Viguera, programador de gameplay a Vic (Barcelona), especialitzat en Unity i backend."],
  ['<p class="eyebrow">Gameplay Programming · Vic, Barcelona</p>', '<p class="eyebrow">Gameplay Programming · Vic, Barcelona</p>'],
  ["<h1>Programo gameplay en Unity. Y lo <em>termino</em>.</h1>", "<h1>Programo gameplay amb Unity. I ho <em>acabo</em>.</h1>"],
  ['<p>Lo que hago para mis juegos y también te puede servir a ti, publicado en itch.io. <a href="free-assets/" hreflang="en" style="color:var(--accent)">Ver los maniquís en movimiento (en inglés)</a>.</p>', '<p>El que faig per als meus jocs i també et pot servir a tu, publicat a itch.io. <a href="free-assets/" hreflang="en" style="color:var(--accent)">Veure els maniquins en moviment (en anglès)</a>.</p>'],
  ['<p class="project-meta">De pago · Próximamente en la Unity Asset Store</p>', '<p class="project-meta">De pagament · Properament a la Unity Asset Store</p>'],
  ["<h3>Joinery: construcción modular para Unity 6</h3>", "<h3>Joinery: construcció modular per a Unity 6</h3>"],
  ["Tus jugadores encajan paredes, suelos y techos, y si una pieza no cabe,\n                                la vista previa se pone roja y explica por qué.", "Els teus jugadors encaixen parets, terres i sostres, i si una peça no hi cap,\n                                la vista prèvia es posa vermella i explica per què."],
  ["Incluye planos, deshacer y rehacer, guardado, derrumbes y controles táctiles,\n                                con todo el código fuente en C#. Ya puedes probar la demo gratis para Windows.", "Inclou plànols, desfer i refer, desat, esfondraments i controls tàctils,\n                                amb tot el codi font en C#. Ja pots provar la demo gratuïta per a Windows."],
  ['hreflang="en">Probar la demo<', 'hreflang="en">Provar la demo<'],
  ['hreflang="en">Ver Joinery (en inglés)<', 'hreflang="en">Veure Joinery (en anglès)<'],
  ['alt="Catálogo de construcción de Joinery con cimientos, suelos, paredes y luces"', 'alt="Catàleg de construcció de Joinery amb fonaments, terres, parets i llums"'],
  ['<h2 id="sobre-mi-title">Un programador de gameplay de Osona</h2>', '<h2 id="sobre-mi-title">Un programador de gameplay d\'Osona</h2>'],
  ["Samuel Viguera · Gameplay Programming · Vic, Barcelona", "Samuel Viguera · Gameplay Programming · Vic, Barcelona"],
];

paths.push(...paths2);

for (const [table, lang] of [[[...DEN, ...EN], "en"], [[...DCA, ...CA], "ca"]]) {
  fs.mkdirSync(path.join(DOCS, lang), { recursive: true });
  build(table, lang, path.join(DOCS, lang, "index.html"));
}
