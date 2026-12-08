<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<svelte:head>
	<title>Podmínky používání — Archaeotag</title>
	<meta name="description" content="Pravidla a podmínky používání platformy Archaeotag." />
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
			<h1 class="text-3xl font-bold tracking-tight">Podmínky používání</h1>
			<p class="text-sm text-slate-500">Účinnost od 25. 5. 2026</p>
		</header>

		<h2>1. Provozovatel a popis služby</h2>
		<p>
			Provozovatelem služby Archaeotag (dále jen „služba" nebo „platforma") je
			<strong>Archeologický ústav AV ČR, Brno, v. v. i.</strong>, Čechyňská 363/19, 602 00 Brno,
			IČO: 68081758.
		</p>
		<p>
			Archaeotag je vzdělávací a výzkumná webová hra zaměřená na crowdsourced anotaci fotografií
			archeologických artefaktů z archivu poskytovaného Archeologickým informačním systémem ČR
			(AIS&nbsp;CR). Cílem je podpořit vědecký výzkum, vzdělávání a tvorbu otevřených datasetů.
		</p>

		<h2>2. Přijetí podmínek</h2>
		<p>Vytvořením účtu a používáním služby potvrzuješ, že:</p>
		<ul>
			<li>jsi se seznámil(a) s těmito podmínkami a souhlasíš s nimi,</li>
			<li>seznámil(a) ses se <a href={resolve('/privacy')}>Zásadami ochrany osobních údajů</a>,</li>
			<li><strong>je ti alespoň 15 let</strong> (služba není určena mladším uživatelům),</li>
			<li>tvoje použití služby je v souladu s těmito podmínkami a platnými právními předpisy.</li>
		</ul>

		<h2>3. Uživatelský účet</h2>
		<ul>
			<li>Pro účet potřebuješ platnou e-mailovou adresu nebo Google účet.</li>
			<li>
				Místo reálného jména používáme <strong>přezdívku</strong>, kterou si zvolíš a která je
				veřejně viditelná.
			</li>
			<li>Jsi zodpovědný(á) za zachování důvěrnosti svého hesla.</li>
			<li>Účet je nepřevoditelný, jeden účet na osobu.</li>
		</ul>

		<h2>4. Pravidla používání</h2>
		<p>Při používání služby se zavazuješ <strong>neprovádět</strong>:</p>
		<ul>
			<li>automatizovaný či hromadný scraping fotografií, dat nebo obsahu,</li>
			<li>nepoctivé skórování (botování, falešné odpovědi, multiúčty pro ovlivnění žebříčku),</li>
			<li>
				používání služby k narušení provozu, k pokusům o získání cizích účtů nebo k jiné nezákonné
				činnosti,
			</li>
			<li>vytváření přezdívek vulgárních, urážlivých nebo porušujících práva třetích osob.</li>
		</ul>
		<p>
			Provozovatel si vyhrazuje právo bez náhrady ukončit účet uživatele, který tato pravidla
			poruší.
		</p>

		<h2>5. Fotografie a obsah</h2>
		<p>
			Fotografie archeologických artefaktů jsou poskytovány AIS&nbsp;CR a jejich užití mimo rámec
			služby je vázáno licencí poskytovatele. <strong
				>Stahování či redistribuce fotek není povolena</strong
			>. Fotografie nejsou přístupné nepřihlášeným uživatelům.
		</p>

		<h2>6. Tvoje anotační příspěvky</h2>
		<p>
			Odpovědi a anotace, které vytváříš v rámci hry, poskytuješ <strong
				>pod licencí
				<a
					href="https://creativecommons.org/publicdomain/zero/1.0/deed.cs"
					target="_blank"
					rel="noopener">CC0 1.0 Universal (Public Domain Dedication)</a
				></strong
			>. Tím:
		</p>
		<ul>
			<li>
				vzdáváš se autorských práv a souvisejících práv k těmto anotacím v největším možném rozsahu,
			</li>
			<li>
				umožňuješ jakékoliv užití anotací — komerční i nekomerční, včetně publikací, datasetů, AI
				tréninku,
			</li>
			<li>provozovatel a jeho výzkumní partneři mohou anotace využívat bez omezení.</li>
		</ul>
		<p>
			Anotace jsou používány v anonymizované či agregované podobě — tvá identita není spojována s
			jednotlivými odpověďmi mimo službu.
		</p>

		<h2>7. Dostupnost služby</h2>
		<p>
			Služba je provozována <strong>bez záruky dostupnosti</strong> (best-effort). Jde o nekomerční a
			vědecký projekt; nezaručujeme nepřetržitý provoz, výkon ani trvalou dostupnost dat. Vyhrazujeme
			si právo službu kdykoliv upravit, omezit nebo ukončit.
		</p>

		<h2>8. Omezení odpovědnosti</h2>
		<p>
			Služba je poskytována <strong>„tak, jak je"</strong>. Provozovatel neručí za:
		</p>
		<ul>
			<li>správnost, úplnost nebo aktuálnost obsahu (vč. heslářového zařazení artefaktů),</li>
			<li>případnou ztrátu uživatelského obsahu, žebříčkového postavení nebo herního progresu,</li>
			<li>škody vzniklé nesprávným použitím služby uživatelem.</li>
		</ul>

		<h2>9. Ukončení účtu</h2>
		<p>
			Účet můžeš kdykoliv trvale zrušit <strong>přímo v aplikaci</strong> v sekci
			<em>Já → Smazat účet (GDPR)</em>, případně požádáním na
			<a href="mailto:amcr@arub.cz">amcr@arub.cz</a>. Po smazání účtu se tvoje anotace anonymizují
			(odpojí od identity) a zůstanou součástí vědeckého datasetu pod licencí CC0.
		</p>

		<h2>10. Změny podmínek</h2>
		<p>
			Vyhrazujeme si právo tyto podmínky aktualizovat. O významných změnách budeš informován(a)
			e-mailem nebo upozorněním v aplikaci. Pokračováním v používání služby po změně vyjadřuješ
			souhlas s novými podmínkami.
		</p>

		<h2>11. Rozhodné právo</h2>
		<p>
			Tyto podmínky se řídí právním řádem České republiky. Případné spory budou řešeny u příslušných
			českých soudů.
		</p>

		<h2>12. Kontakt</h2>
		<p>
			Otázky k podmínkám: <a href="mailto:amcr@arub.cz">amcr@arub.cz</a>
		</p>
	</article>
</div>
