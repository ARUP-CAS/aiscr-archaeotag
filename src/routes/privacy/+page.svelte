<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Zásady ochrany osobních údajů — Archaeotag</title>
	<meta
		name="description"
		content="Jak Archaeotag zpracovává osobní údaje uživatelů. GDPR-compliant."
	/>
</svelte:head>

<div class="relative min-h-screen overflow-hidden bg-slate-50">
	<nav class="sticky top-0 z-30 border-b border-slate-200/60 bg-white/75 backdrop-blur-xl">
		<div class="mx-auto flex max-w-3xl items-center justify-between px-5 py-3 sm:px-8">
			<a
				href={resolve('/about')}
				class="flex items-center gap-2 text-xl tracking-tight transition hover:opacity-80"
			>
				<img src="/archaeotag-logo.svg" alt="" class="h-6 w-6" />
				<span
					><span class="font-normal text-slate-700">Archaeo</span><span
						class="font-extrabold text-slate-900">Tag</span
					></span
				>
			</a>
			<a href={resolve('/about')} class="text-xs font-medium text-slate-500 hover:text-slate-700"
				>← Zpět</a
			>
		</div>
	</nav>

	<article
		class="mx-auto prose max-w-3xl space-y-6 px-5 pt-10 pb-16 prose-slate sm:px-8 prose-headings:tracking-tight prose-h1:text-3xl prose-h2:mt-8 prose-h2:text-xl prose-h3:text-base prose-a:text-rust-700"
	>
		<header class="not-prose space-y-1">
			<span class="text-xs font-semibold tracking-wide text-rust-700 uppercase">Legal</span>
			<h1 class="text-3xl font-bold tracking-tight">Zásady ochrany osobních údajů</h1>
			<p class="text-sm text-slate-500">Účinnost od 25. 5. 2026</p>
		</header>

		<h2>1. Správce osobních údajů</h2>
		<p>Správcem osobních údajů ve smyslu Nařízení (EU) 2016/679 (GDPR) je:</p>
		<p>
			<strong>Archeologický ústav AV ČR, Brno, v. v. i.</strong><br />
			Čechyňská 363/19, 602 00 Brno<br />
			IČO: 68081758<br />
			E-mail pro GDPR žádosti: <a href="mailto:amcr@arub.cz">amcr@arub.cz</a>
		</p>

		<h2>2. Jaké údaje zpracováváme</h2>
		<p>
			<strong>Služba je určena uživatelům starším 15 let.</strong> Z důvodu zjednodušeného souhlasu se
			zpracováním osobních údajů (čl. 8 GDPR ve spojení s českým výkladem) nevytváříme účty mladším uživatelům.
		</p>
		<p>
			Archaeotag (dále jen „služba") zpracovává pouze nezbytné údaje pro provoz herní platformy:
		</p>
		<ul>
			<li><strong>E-mailová adresa</strong> — pro přihlášení a komunikaci se službou</li>
			<li><strong>Přezdívka</strong> — veřejně zobrazovaná v žebříčku a u tvých odpovědí</li>
			<li><strong>Heslo</strong> — uloženo pouze v podobě bezpečného otisku (hash)</li>
			<li>
				<strong>Profilové informace</strong> (nepovinné): instituce, role (student / akademik / amatér),
				preferované kategorie a období
			</li>
			<li><strong>Herní data</strong>: tvoje odpovědi, časy, denní streak, statistiky</li>
			<li>
				<strong>Technické údaje</strong>: IP adresa (v provozních logu webového serveru po dobu 30
				dní), session cookie
			</li>
		</ul>
		<p>
			<strong>Vědomě neukládáme reálná jména.</strong> Přihlášení přes Google poskytne tvé reálné jméno
			z Google profilu, ale to bezprostředně po prvním přihlášení přepíšeme přezdívkou, kterou si zvolíš
			v úvodním nastavení účtu.
		</p>

		<h2>3. Účel a právní základ zpracování</h2>
		<table class="w-full text-sm">
			<thead>
				<tr class="border-b border-slate-200">
					<th class="py-2 text-left">Účel</th>
					<th class="py-2 text-left">Právní základ</th>
				</tr>
			</thead>
			<tbody>
				<tr class="border-b border-slate-100">
					<td class="py-2">Vytvoření a správa účtu</td>
					<td class="py-2">Plnění smlouvy (čl. 6 odst. 1 b) GDPR)</td>
				</tr>
				<tr class="border-b border-slate-100">
					<td class="py-2">Provoz hry, statistiky, žebříčky</td>
					<td class="py-2">Plnění smlouvy / oprávněný zájem (čl. 6 odst. 1 b/f)</td>
				</tr>
				<tr class="border-b border-slate-100">
					<td class="py-2">Anonymizovaný výzkum a tvorba datasetů</td>
					<td class="py-2">Oprávněný zájem správce — vědecký výzkum (čl. 6 odst. 1 f)</td>
				</tr>
				<tr>
					<td class="py-2">Provozní logy (bezpečnost)</td>
					<td class="py-2">Oprávněný zájem (čl. 6 odst. 1 f)</td>
				</tr>
			</tbody>
		</table>

		<h2>4. Předávání údajů třetím stranám</h2>
		<p>
			Tvé osobní údaje <strong>nesdílíme s nikým mimo provoz služby</strong>. Údaje zpracovávají
			tito zpracovatelé:
		</p>
		<ul>
			<li>
				<strong>Google Cloud Platform (Frankfurt, EU)</strong> — hosting serveru a úložiště fotografií
			</li>
			<li>
				<strong>Google LLC</strong> — pouze pokud se přihlásíš přes Google OAuth (přihlášení samotné)
			</li>
		</ul>
		<p>
			Tvé anotační odpovědi jsou pod licencí <strong>CC0 (Public Domain)</strong> a mohou být
			použity ve vědeckém výzkumu, publikacích a otevřených datasetech vždy
			<em>v anonymizované či agregované podobě</em> bez identifikace tvé přezdívky nebo účtu.
		</p>

		<h2>5. Doba uchování</h2>
		<ul>
			<li><strong>Účet a profil</strong>: po dobu existence tvého účtu</li>
			<li><strong>Provozní logy</strong>: 30 dní</li>
			<li>
				<strong>Anotační odpovědi</strong>: trvale, ale po smazání účtu se
				<strong>anonymizují</strong> (odpojí od identity, zachovají se pro statistický a vědecký výzkum)
			</li>
		</ul>

		<h2>6. Tvoje práva</h2>
		<p>Podle GDPR máš tato práva:</p>
		<ul>
			<li><strong>Právo na přístup</strong> — víš, jaké údaje o tobě zpracováváme</li>
			<li><strong>Právo na opravu</strong> — můžeš upravit svou přezdívku či profil v aplikaci</li>
			<li><strong>Právo na výmaz</strong> („být zapomenut") — můžeš požádat o smazání účtu</li>
			<li><strong>Právo na omezení zpracování</strong></li>
			<li><strong>Právo na přenositelnost údajů</strong> — můžeš požádat o export</li>
			<li><strong>Právo vznést námitku</strong> proti zpracování z oprávněného zájmu</li>
			<li>
				<strong>Právo podat stížnost</strong> u Úřadu pro ochranu osobních údajů (<a
					href="https://www.uoou.cz/"
					target="_blank"
					rel="noopener">www.uoou.cz</a
				>)
			</li>
		</ul>
		<p>
			Pro uplatnění práv nás kontaktuj na <a href="mailto:amcr@arub.cz">amcr@arub.cz</a>. Reagujeme
			do 30 dní.
		</p>
		<p>
			<strong>Self-service smazání účtu:</strong> právo na výmaz můžeš uplatnit i přímo v aplikaci v
			sekci <em>Já → Smazat účet (GDPR)</em>. Smazání je okamžité a nevratné. Tvé anotace zůstanou v
			anonymizované podobě (bez vazby na tvůj účet) pro statistický a vědecký výzkum.
		</p>

		<h2>7. Cookies</h2>
		<p>
			Používáme pouze nezbytnou <strong>session cookie</strong> pro udržení tvého přihlášení. Nepoužíváme
			analytické ani reklamní cookies třetích stran.
		</p>

		<h2>8. Zabezpečení</h2>
		<ul>
			<li>Veškerá komunikace probíhá pouze přes HTTPS (TLS s aktuálním certifikátem)</li>
			<li>Hesla jsou ukládána ve formě bezpečného hashe (bcrypt)</li>
			<li>Server běží v EU (Frankfurt), data se neopouští EU</li>
			<li>Přístup k DB má pouze nezbytný okruh osob</li>
		</ul>

		<h2>9. Změny zásad</h2>
		<p>
			O významných změnách informujeme e-mailem nebo upozorněním v aplikaci. Aktuální verze je vždy
			dostupná na <a href="https://archaeotag.aiscr.cz/privacy">archaeotag.aiscr.cz/privacy</a>.
		</p>

		<h2>10. Kontakt</h2>
		<p>
			Pro jakékoliv otázky nebo žádosti týkající se ochrany osobních údajů:
			<a href="mailto:amcr@arub.cz">amcr@arub.cz</a>
		</p>
	</article>
</div>
