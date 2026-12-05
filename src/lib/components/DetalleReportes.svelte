<script>
	import { onDestroy } from 'svelte';
	import { descargarEventosReporte, enviarEventosReporte, obtenerEventosReporte } from '#lib/services/api_reportes.js';

	export let periodo;
	export let idZona;
	export let zonaHoraria;
	export let tipos;
	export let tipoEvento = '';

	let controlador;
	let datos;
	let cargando = true;
	let pagina = 1;
	let error = '';
	let accion = '';
	let mensaje = '';
	let errorAccion = '';
	let formatoCorreo = 'pdf';

	$: filtros = { desde: periodo.desde, hasta: periodo.hasta, id_zona: idZona,
		tipo_evento: tipoEvento, zona_horaria: zonaHoraria };
	$: totalPaginas = Math.ceil((datos?.total ?? 0) / (datos?.por_pagina ?? 25));
	$: excedeLimite = datos?.total > datos?.limite_exportacion;
	$: if (typeof window !== 'undefined') buscar(filtros, pagina);

	async function buscar(seleccion, numero) {
		controlador?.abort();
		const actual = new AbortController();
		controlador = actual;
		error = '';
		cargando = true;
		try {
			const resultado = await obtenerEventosReporte(seleccion, numero, actual.signal);
			if (actual.signal.aborted) return;
			const ultima = Math.max(1, Math.ceil(resultado.total / resultado.por_pagina));
			if (numero > ultima) pagina = ultima;
			else datos = resultado;
		} catch (fallo) {
			if (!actual.signal.aborted) error = fallo.message;
		} finally {
			if (!actual.signal.aborted) cargando = false;
		}
	}

	function cambiarTipo(evento) {
		tipoEvento = evento.currentTarget.value;
		pagina = 1;
		mensaje = '';
		errorAccion = '';
	}

	async function realizarAccion(tipo, formato) {
		if (cargando || accion || excedeLimite || !datos?.total) return;
		accion = tipo;
		mensaje = '';
		errorAccion = '';
		try {
			if (tipo === 'correo') {
				const resultado = await enviarEventosReporte(filtros, formato);
				mensaje = 'El servidor de correo aceptó el envío a ' + resultado.destinatario + '.';
			} else {
				const archivo = await descargarEventosReporte(filtros, formato);
				const url = URL.createObjectURL(archivo);
				const enlace = document.createElement('a');
				enlace.href = url;
				enlace.download = `eventos-${filtros.desde}-${filtros.hasta}.${formato}`;
				document.body.append(enlace);
				enlace.click();
				enlace.remove();
				setTimeout(() => URL.revokeObjectURL(url), 15_000);
			}
		} catch (fallo) {
			errorAccion = fallo.message;
		} finally {
			accion = '';
		}
	}

	onDestroy(() => controlador?.abort());
</script>

<section class="panel mb-3">
	<div class="panel__head">
		<div>
			<h3>Detalle de eventos vehiculares</h3>
			<p>Una fila por evento activo. El rango superior se aplica a la fecha del evento.</p>
		</div>
	</div>
	<div class="panel__body">
		<div class="acciones">
			<div class="filter-field filter-field--md">
				<label for="rep-tipo-evento">Tipo de evento</label>
				<select id="rep-tipo-evento" class="form-select form-select-sm" value={tipoEvento} on:change={cambiarTipo} disabled={!!accion}>
					<option value="">Todos los tipos</option>
					{#if tipoEvento && !tipos.some(tipo => tipo.tipo_evento === tipoEvento)}
						<option value={tipoEvento}>{tipoEvento}</option>
					{/if}
					{#each tipos as tipo (tipo.tipo_evento)}
						<option value={tipo.tipo_evento}>{tipo.tipo_evento}</option>
					{/each}
				</select>
			</div>
			<button class="btn btn-quiet btn-sm" type="button" on:click={() => realizarAccion('descarga', 'pdf')} disabled={cargando || !!error || !!accion || !datos?.total || excedeLimite}>Descargar PDF</button>
			<button class="btn btn-quiet btn-sm" type="button" on:click={() => realizarAccion('descarga', 'xlsx')} disabled={cargando || !!error || !!accion || !datos?.total || excedeLimite}>Descargar Excel</button>
		</div>
		{#if datos?.correo_destino}
			<form class="acciones mt-3" on:submit|preventDefault={() => realizarAccion('correo', formatoCorreo)}>
				<div class="filter-field">
					<label for="rep-formato-correo">Adjunto para {datos.correo_destino}</label>
					<select id="rep-formato-correo" class="form-select form-select-sm" bind:value={formatoCorreo} disabled={!!accion}>
						<option value="pdf">PDF</option>
						<option value="xlsx">Excel</option>
					</select>
				</div>
				<button class="btn btn-accent btn-sm" type="submit" disabled={cargando || !!error || !!accion || !datos.total || excedeLimite}>Enviar por correo</button>
			</form>
		{/if}
		{#if accion}<p class="mt-3 mb-0" role="status">{accion === 'correo' ? 'Enviando reporte…' : 'Generando archivo…'}</p>{/if}
		{#if mensaje}<p class="mt-3 mb-0" role="status">{mensaje}</p>{/if}
		{#if errorAccion}<p class="alert-app mt-3 mb-0" role="alert">{errorAccion}</p>{/if}
		{#if cargando}<p class="mt-3 mb-0" role="status">Consultando eventos…</p>
		{:else if error}
			<p class="alert-app mt-3" role="alert">{error}</p>
			<button class="btn btn-quiet btn-sm" type="button" on:click={() => buscar(filtros, pagina)}>Reintentar consulta</button>
		{:else if !datos?.total}
			<p class="mt-3 mb-0" role="status">No hay eventos con los filtros seleccionados.</p>
		{:else}
			<p class="mt-3 mb-0" role="status">{datos.total.toLocaleString('es-CO')} eventos · Página {datos.pagina} de {totalPaginas} · {zonaHoraria}</p>
			{#if excedeLimite}
				<p class="mt-2 mb-0">Para exportar o enviar, reduce la búsqueda a {datos.limite_exportacion.toLocaleString('es-CO')} eventos o menos.</p>
			{/if}
		{/if}
	</div>
	{#if !cargando && !error && datos?.filas.length}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex (Permite desplazar la tabla mediante el teclado.) -->
		<div class="table-wrap" role="region" aria-label="Detalle de eventos vehiculares" tabindex="0">
			<table class="data-table">
				<thead><tr><th scope="col">Fecha y hora</th><th scope="col">Placa</th><th scope="col">Tipo</th><th scope="col">Zona</th><th scope="col">Cámara</th></tr></thead>
				<tbody>
					{#each datos.filas as fila}
						<tr><td>{fila.fecha_hora.replace('T', ' ').slice(0, 19)}</td><td>{fila.placa}</td><td>{fila.tipo_evento}</td><td>{fila.zona}</td><td>{fila.camara}</td></tr>
					{/each}
				</tbody>
			</table>
		</div>
		{#if totalPaginas > 1}
			<div class="panel__foot acciones">
				<button class="btn btn-quiet btn-sm" type="button" disabled={pagina <= 1 || !!accion} on:click={() => pagina -= 1}>Anterior</button>
				<button class="btn btn-quiet btn-sm" type="button" disabled={pagina >= totalPaginas || !!accion} on:click={() => pagina += 1}>Siguiente</button>
			</div>
		{/if}
	{/if}
</section>

<style>
	.acciones { display: flex; flex-wrap: wrap; align-items: end; gap: .65rem; }
</style>
