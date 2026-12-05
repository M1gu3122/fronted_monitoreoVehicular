export function estaDentro(visita, ahora = Date.now()) {
 return visita.estado === true && !visita.fecha_salida && Date.parse(visita.fecha_entrada) <= ahora;
}

export function estadoVisita(visita) {
 if (!visita.estado) return 'Inactiva';
 if (visita.fecha_salida) return 'Finalizada';
 return estaDentro(visita) ? 'En curso' : 'Por iniciar';
}
