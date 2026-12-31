'use strict';
'require form';
'require fs';
'require uci';
'require ui';
'require view';

return view.extend({
	load() {
		return uci.load('yongqiang');
	},

	render() {
		let m, s, o;

		m = new form.Map('yongqiang',
			_('永强网络 · 服务与访问控制'),
			_('所有开关默认关闭，勾选并保存后立即生效。开启 WAN 管理前请先修改默认密码并限制来源 IP。'));

		/* ---------- 全部开关 ---------- */
		s = m.section(form.TypedSection, 'services', _('开关设置'));
		s.anonymous = true;

		o = s.option(form.Flag, 'wan_admin', _('允许从 WAN 口访问 LuCI / SSH'));
		o.default = '0';
		o.rmempty = false;
		o.description = _('默认仅允许从 LAN 口管理。勾选后放行下方 TCP 端口，并解除 SSH 仅监听 LAN 的限制。');

		o = s.option(form.Value, 'wan_ports', _('放行 TCP 端口'));
		o.default = '22 80';
		o.rmempty = false;
		o.placeholder = '22 80';
		o.description = _('空格分隔，例如 22 80；22=SSH，80=LuCI 管理页面。');
		o.depends('wan_admin', '1');

		o = s.option(form.Value, 'wan_src_ip', _('允许来源 IP / 网段（可选）'));
		o.placeholder = '192.168.10.0/24';
		o.datatype = 'cidr';
		o.description = _('留空表示允许任意 WAN 来源；建议填写可信网段以降低暴露风险。');
		o.depends('wan_admin', '1');

		/* ---------- 自研服务开关 ---------- */
		o = s.option(form.Flag, 'acsd', _('启用 TR-069 / CWMP ACS（acsd）'));
		o.default = '0';
		o.rmempty = false;
		o.description = _('自研轻量 ACS 服务：CWMP 监听 :7547，管理 API :8080，数据库 /etc/acs/acs.db。');

		o = s.option(form.Flag, 'pppoe_server', _('启用 PPPoE 服务端'));
		o.default = '0';
		o.rmempty = false;
		o.description = _('在 br-lan 上启动 PPPoE 拨号服务，地址池 10.8.0.100 起，可在「网络 → PPPoE」调整实例。');

		const origSave = m.save.bind(m);
		m.save = function (cb, silent) {
			return origSave(cb, silent).then(() =>
				fs.exec('/etc/init.d/yongqiang-ctl', ['apply'])
			).then((res) => {
				if (res && res.code && res.code !== 0) {
					ui.addNotification(null, E('p', _('服务开关应用失败：%s').format(res.stderr || res.code)), 'error');
				} else {
					ui.addNotification(null, E('p', _('设置已保存并应用')), 'info');
				}
			}).catch((e) => {
				ui.addNotification(null, E('p', _('服务开关应用失败：%s').format(e)), 'error');
			});
		};

		return m.render();
	}
});
