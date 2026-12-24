'use strict';
'require baseclass';
'require rpc';
'require tools.statuscache as statuscache';

var callSystemInfo = rpc.declare({
	object: 'system',
	method: 'info'
});

function memBar(label, value, total) {
	var maximum = Number(total);
	if (!Number.isFinite(maximum) || maximum <= 0)
		return String.format('%1024.2mB', value);

	var used = Math.min(maximum, Math.max(0, Number(value)));
	var pc = 100 * used / maximum;

	return E('div', {
		'class': 'cbi-progressbar',
		'role': 'progressbar',
		'aria-label': label,
		'aria-valuemin': 0,
		'aria-valuemax': maximum,
		'aria-valuenow': used,
		'title': '%s / %s (%d%%)'.format(
			String.format('%1024.2mB', used),
			String.format('%1024.2mB', maximum), Math.floor(pc))
	}, E('div', { 'style': 'width:%.2f%%'.format(pc) }));
}

return baseclass.extend({
	title: _('Memory'),

	load: function() {
		return L.resolveDefault(statuscache.get('system.info', callSystemInfo), {});
	},

	render: function(systeminfo) {
		var mem = L.isObject(systeminfo.memory) ? systeminfo.memory : {},
		    total = Number(mem.total) || 0,
		    free = Number(mem.free) || 0,
		    buffered = Number(mem.buffered) || 0,
		    cached = Number(mem.cached) || 0,
		    available = (mem.available != null && Number.isFinite(Number(mem.available)))
			? Number(mem.available) : free + buffered,
		    used = Math.max(0, total - free - buffered - cached);

		var fields = [
			[ _('Available'), available, total ],
			[ _('Used'), used, total ],
			[ _('Buffered'), buffered, total ],
			[ _('Cached'), cached, total ]
		];

		var swap = systeminfo.swap || {};
		if (Number(swap.total) > 0)
			fields.push([ _('Swap free'), Number(swap.free) || 0, Number(swap.total) ]);

		return E('table', { 'class': 'table' }, fields.map(function(f) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td left', 'width': '33%' }, f[0]),
				E('td', { 'class': 'td left' }, memBar(f[0], f[1], f[2]))
			]);
		}));
	}
});
