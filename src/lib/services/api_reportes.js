import { solicitarAPI } from '#lib/services/api_auth.js';

const URL_BASE = '/api/reportes/';

function obtenerDetalle(cuerpo) {
	if (!cuerpo) {
		return '';
	}

	if (typeof cuerpo === 'string') {
		return cuerpo;
	}

	if (typeof cuerpo.detail === 'string') {
		return cuerpo.detail;
	}

	if (Array.isArray(cuerpo.detail)) {
		return cuerpo.detail
			.map((detalle) => detalle.msg || JSON.stringify(detalle))
			.join('; ');
	}

	if (typeof cuerpo.mensaje === 'string') {
		return cuerpo.mensaje;
	}

	return '';
}

async function procesarRespuesta(respuesta) {
	const texto = await respuesta.text();
	let cuerpo = null;

	if (texto) {
		try {
			cuerpo = JSON.parse(texto);
		} catch {
			cuerpo = texto;
		}
	}

	if (!respuesta.ok) {
		const detalle = obtenerDetalle(cuerpo);
		throw new Error('Error ' + respuesta.status + ': ' + (detalle || respuesta.statusText));
	}

	return cuerpo;
}

function crearConsulta(parametros) {
	const consulta = new URLSearchParams();
	for (const [nombre, valor] of Object.entries(parametros)) {
		if (valor !== '' && valor !== null && valor !== undefined) consulta.set(nombre, String(valor));
	}
	return consulta.size ? '?' + consulta.toString() : '';
}

export async function obtenerReportes(parametros = {}, signal) {
	return procesarRespuesta(await solicitarAPI(URL_BASE + crearConsulta(parametros), { signal }));
}

export async function obtenerEventosReporte(filtros, pagina, signal) {
	const consulta = crearConsulta({ ...filtros, pagina });
	return procesarRespuesta(await solicitarAPI(URL_BASE + 'eventos' + consulta, { signal, cache: 'no-store' }));
}

export async function descargarEventosReporte(filtros, formato) {
	const respuesta = await solicitarAPI(URL_BASE + 'eventos/exportar/' + formato + crearConsulta(filtros), { cache: 'no-store' });
	if (!respuesta.ok) await procesarRespuesta(respuesta);
	return respuesta.blob();
}

export async function enviarEventosReporte(filtros, formato) {
	const datos = Object.fromEntries(Object.entries(filtros).filter(([, valor]) => valor !== '' && valor != null));
	return procesarRespuesta(await solicitarAPI(URL_BASE + 'eventos/correo', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ ...datos, formato })
	}));
}
