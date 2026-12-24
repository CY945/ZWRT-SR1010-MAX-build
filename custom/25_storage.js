'use strict';
'require baseclass';
'require rpc';
'require tools.statuscache as statuscache';

var callSystemInfo = rpc.declare({
	object: 'system',
	method: 'info'
});

var callMountPoints = rpc.declare({
	object: 'luci',
	method: 'getMountPoints'
});

function bar(used, total) {
	var pc = total > 0 ? Math.floor(100 * used / total) : 0;

	return E('div', {
		'class': 'cbi-progressbar',
		'title': '%s / %s (%d%%)'.format(
			String.format('%1024.2mB', used),
			String.format('%1024.2mB', total), pc)
	}, E('div', { 'style': 'width:%d%%'.format(pc) }));
}

return baseclass.extend({
	title: _('Storage'),

	load: function() {
		return Promise.all([
			L.resolveDefault(statuscache.get('system.info', callSystemInfo), {}),
			L.resolveDefault(callMountPoints(), [])
		]);
	},

	render: function(data) {
		var info = data[0] || {},
		    mounts = Array.isArray(data[1]) ? data[1]
			: (data[1] && Array.isArray(data[1].result)) ? data[1].result : [],
		    root = L.isObject(info.root) ? info.root : {},
		    rows = [];

		var rootTotal = Number(root.total) * 1024,
		    rootUsed = Number(root.used) * 1024;

		if (Number.isFinite(rootTotal) && rootTotal > 0)
			rows.push([ _('Disk space'), rootUsed, rootTotal ]);

		mounts.forEach(function(m) {
			var mp = m.mount || m.mountpoint,
			    size = Number(m.size),
			    free = Number(m.free);

			if (!mp || mp == '/' || /^\/(rom|dev)(\/|$)/.test(mp))
				return;
			if (!Number.isFinite(size) || size <= 0)
				return;

			rows.push([ mp, size - (Number.isFinite(free) ? free : 0), size ]);
		});

		if (!rows.length)
			rows.push([ '/', '?', '?' ]);

		return E('table', { 'class': 'table' }, rows.map(function(r) {
			return E('tr', { 'class': 'tr' }, [
				E('td', { 'class': 'td left', 'width': '33%' }, r[0]),
				E('td', { 'class': 'td left' },
					typeof r[1] == 'number' ? bar(r[1], r[2]) : '?')
			]);
		}));
	}
});
