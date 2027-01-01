'use strict';
'require form';
'require fs';
'require uci';
'require ui';
'require view';

return view.extend({
	load() {
		return Promise.all([uci.load('yongqiang'), uci.load('network')]);
	},

	render() {
		let m, s, o;

		m = new form.Map('yongqiang',
			_('永强网络 · 服务与访问控制'),
			_('全部服务默认关闭，按需勾选并点击「保存并应用」立即生效。开启 WAN 管理前请先改掉默认密码，建议同时限制来源网段。'));

		/* ================= 1. 访问控制与内置服务 ================= */
		s = m.section(form.NamedSection, 'access', 'access', _('访问控制与内置服务'),
			_('管理通道安全设置，以及自研 TR-069 服务。'));
		s.addremove = false;

		o = s.option(form.Flag, 'console_login', _('本地控制台（接显示器 / 串口）需账号密码登录'));
		o.default = '1';
		o.rmempty = false;
		o.description = _('开启后接显示器或串口线进入控制台必须输入 root 账号与密码；关闭则免密自动登录 root。');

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

		o = s.option(form.Flag, 'acsd', _('启用 TR-069 / CWMP ACS（acsd）'));
		o.default = '0';
		o.rmempty = false;
		o.description = _('自研轻量 ACS 服务：CWMP 监听 :7547，管理 API :8080，数据库 /etc/acs/acs.db。');

		/* ================= 2. PPPoE 服务端 ================= */
		s = m.section(form.NamedSection, 'pppoe_srv', 'pppoe', _('PPPoE 服务端'),
			_('在指定端口上提供 PPPoE 拨号接入（rp-pppoe-server）。账号见下方表格。'));
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', _('启用 PPPoE 服务端'));
		o.default = '0';
		o.rmempty = false;
		o.description = _('勾选后保存立即生效；关闭时会停止服务但保留下方配置。');

		o = s.option(form.ListValue, 'interface', _('绑定接口 / 端口'));
		o.default = 'lan';
		o.rmempty = false;
		uci.sections('network', 'interface').forEach(function (sec) {
			const nm = sec['.name'];
			if (nm && sec.proto !== 'wireguard' && nm.indexOf('wan6') !== 0 && nm.indexOf('loopback') !== 0)
				o.value(nm, nm + (sec.device ? '（' + sec.device + '）' : ''));
		});
		o.description = _('PPPoE 客户端从该逻辑接口对应的物理端口拨入，例如 lan = eth1 / br-lan。');

		o = s.option(form.Value, 'ac_name', _('AC 名称（AC-Name）'));
		o.default = 'yongqiang-ac';
		o.rmempty = false;
		o.description = _('PPPoE 服务端标识，客户端拨号时可见。');

		o = s.option(form.Value, 'service_name', _('服务名（Service-Name）'));
		o.default = 'yongqiang-internet';
		o.rmempty = false;
		o.description = _('客户端可指定此服务名拨入，留默认即可。');

		o = s.option(form.Value, 'localip', _('服务端 IP（网关地址）'));
		o.default = '10.8.0.1';
		o.datatype = 'ipaddr';
		o.rmempty = false;

		o = s.option(form.Value, 'firstremoteip', _('客户端起始分配 IP'));
		o.default = '10.8.0.100';
		o.datatype = 'ipaddr';
		o.rmempty = false;
		o.description = _('从该地址开始按序给拨号客户端分配 IP。');

		o = s.option(form.Value, 'maxsessions', _('最大会话数'));
		o.default = '64';
		o.datatype = 'range(1,1024)';
		o.rmempty = false;

		o = s.option(form.Value, 'dns1', _('下发 DNS 1'));
		o.default = '223.5.5.5';
		o.datatype = 'ipaddr';
		o.rmempty = true;
		o.description = _('通过 PPP 的 ms-dns 推送给拨号客户端。');

		o = s.option(form.Value, 'dns2', _('下发 DNS 2（可选）'));
		o.default = '119.29.29.29';
		o.datatype = 'ipaddr';
		o.rmempty = true;

		s = m.section(form.NamedSection, 'voice_srv', 'voice', _('语音服务器（Asterisk PJSIP）'),
			_('内置 Asterisk PJSIP PBX：在下方登记分机号与密码后，话机或软电话注册到本机即可分机互拨。'));
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', _('启用语音服务器'));
		o.default = '0';
		o.rmempty = false;

		o = s.option(form.Value, 'bind', _('SIP 监听地址'));
		o.default = '0.0.0.0';
		o.rmempty = false;
		o.description = _('0.0.0.0 表示监听所有接口；填 192.168.1.1 则只监听 LAN。');

		o = s.option(form.Value, 'port', _('SIP 端口'));
		o.default = '5060';
		o.datatype = 'port';
		o.rmempty = false;

		/* ================= 4. 动态 DNS ================= */
		s = m.section(form.NamedSection, 'ddns_main', 'ddns', _('动态 DNS（DDNS）'),
			_('把域名解析自动更新为本机 WAN 口 IP（ddns-scripts）。需固件已含 ddns-scripts 及对应服务商脚本。'));
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', _('启用动态 DNS'));
		o.default = '0';
		o.rmempty = false;

		o = s.option(form.ListValue, 'service', _('服务商 / 接口类型'));
		o.default = 'aliyun.com';
		o.rmempty = false;
		o.value('aliyun.com', '阿里云 DNS（aliyun.com）');
		o.value('cloudflare.com-v4', 'Cloudflare（cloudflare.com-v4）');
		o.value('dnspod.com', '腾讯云 DNSPod（dnspod.com）');
		o.value('no-ip.com', 'No-IP（no-ip.com）');
		o.value('duckdns.org', 'DuckDNS（duckdns.org）');
		o.value('3322.org', '希网 3322.org');
		o.value('custom', '自定义 URL（custom）');

		o = s.option(form.Value, 'domain', _('域名 / 主机名'));
		o.placeholder = 'home.example.com';
		o.rmempty = true;
		o.description = _('要更新的完整域名，例如 nas.example.com；DuckDNS 填子域名即可。');

		o = s.option(form.Value, 'username', _('用户名 / AccessKey ID / 邮箱'));
		o.rmempty = true;
		o.description = _('阿里云填 AccessKey ID；Cloudflare 填账号邮箱并配合 Global API Key；DNSPod 填 ID；DuckDNS 可留空。');

		o = s.option(form.Value, 'password', _('密码 / AccessKey Secret / API Token'));
		o.password = true;
		o.rmempty = true;

		o = s.option(form.Value, 'update_url', _('自定义更新 URL（仅 custom）'));
		o.placeholder = 'https://example.com/update?host=[DOMAIN]&ip=[IP]&user=[USERNAME]&pass=[PASSWORD]';
		o.rmempty = true;
		o.description = _('服务商选「自定义 URL」时填写，支持 [DOMAIN] [USERNAME] [PASSWORD] [IP] 占位符。');

		o = s.option(form.ListValue, 'interface', _('IP 来源接口'));
		o.default = 'wan';
		o.rmempty = false;
		uci.sections('network', 'interface').forEach(function (sec) {
			const nm = sec['.name'];
			if (nm && sec.proto !== 'wireguard' && nm.indexOf('wan6') !== 0 && nm.indexOf('loopback') !== 0)
				o.value(nm, nm + (sec.device ? '（' + sec.device + '）' : ''));
		});
		o.description = _('取该接口当时的 IPv4 地址作为解析记录。');

		o = s.option(form.Value, 'interval', _('检查间隔（分钟）'));
		o.default = '10';
		o.datatype = 'range(1,1440)';
		o.rmempty = false;
		o.description = _('每隔多少分钟检测一次 IP 是否变化。');

		/* ================= 5. VPN ================= */
		s = m.section(form.NamedSection, 'pptp_srv', 'pptp', _('VPN · PPTP 服务端'),
			_('PPTP 拨号 VPN（内置 pptpd，兼容 Windows/手机自带 VPN）。启用后自动在防火墙放行 TCP 1723 与 GRE。靠 MSCHAPv2 认证，请设置强密码。'));
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', _('启用 PPTP 服务端'));
		o.default = '0';
		o.rmempty = false;

		o = s.option(form.Value, 'localip', _('VPN 服务端 IP'));
		o.default = '192.168.100.1';
		o.datatype = 'ipaddr';
		o.rmempty = false;

		o = s.option(form.Value, 'remoteip', _('客户端地址池'));
		o.default = '192.168.100.20-40';
		o.rmempty = false;
		o.description = _('支持区间写法 192.168.100.20-40，或单段 192.168.100.20/24（须与上方同网段）。');

		o = s.option(form.Value, 'dns1', _('下发 DNS 1'));
		o.default = '223.5.5.5';
		o.datatype = 'ipaddr';
		o.rmempty = true;

		o = s.option(form.Value, 'dns2', _('下发 DNS 2（可选）'));
		o.default = '119.29.29.29';
		o.datatype = 'ipaddr';
		o.rmempty = true;

		s = m.section(form.NamedSection, 'softether_srv', 'softether', _('VPN · SoftEther 服务'),
			_('内置 SoftEther VPN Server（支持 L2TP/IPsec、OpenVPN、SSTP 等）。此处仅做启停，用户/虚拟网卡等请用「状态 → SoftEther Status」或 vpncmd 配置。'));
		s.addremove = false;

		o = s.option(form.Flag, 'enabled', _('启用 SoftEther VPN 服务'));
		o.default = '0';
		o.rmempty = false;

		/* ================= 6. 账号表格 ================= */
		s = m.section(form.GridSection, 'pppoe_account', _('PPPoE 拨号账号'),
			_('PPPoE 客户端拨号认证用的用户名 / 密码（CHAP）。可指定固定 IP，留空自动分配。'));
		s.anonymous = true;
		s.addremove = true;
		s.addbtntitle = _('添加 PPPoE 账号');

		o = s.option(form.Value, 'username', _('用户名'));
		o.rmempty = false;
		o.placeholder = 'user001';

		o = s.option(form.Value, 'password', _('密码'));
		o.password = true;
		o.rmempty = false;

		o = s.option(form.Value, 'ip', _('固定 IP（可空）'));
		o.datatype = 'ipaddr';
		o.placeholder = '留空自动分配';

		s = m.section(form.GridSection, 'voice_ext', _('SIP 分机'),
			_('Asterisk SIP 分机：分机号建议 1001 起；话机配置服务器为本机 IP、端口为上方 SIP 端口。'));
		s.anonymous = true;
		s.addremove = true;
		s.addbtntitle = _('添加分机');

		o = s.option(form.Value, 'number', _('分机号'));
		o.rmempty = false;
		o.placeholder = '1001';

		o = s.option(form.Value, 'password', _('注册密码'));
		o.password = true;
		o.rmempty = false;

		o = s.option(form.Value, 'callerid', _('显示名（可空）'));
		o.placeholder = '前台';

		s = m.section(form.GridSection, 'pptp_account', _('PPTP VPN 账号'),
			_('PPTP 客户端拨号用的用户名 / 密码。'));
		s.anonymous = true;
		s.addremove = true;
		s.addbtntitle = _('添加 PPTP 账号');

		o = s.option(form.Value, 'username', _('用户名'));
		o.rmempty = false;
		o.placeholder = 'vpnuser';

		o = s.option(form.Value, 'password', _('密码'));
		o.password = true;
		o.rmempty = false;

		o = s.option(form.Value, 'ip', _('限定 IP（可空）'));
		o.datatype = 'ipaddr';
		o.placeholder = '*（任意）';

		const TABS = [
			{ id: 'access', label: '访问控制与内置服务' },
			{ id: 'pppoe', label: 'PPPoE 服务端' },
			{ id: 'voice', label: '语音服务器' },
			{ id: 'ddns', label: '动态 DNS' },
			{ id: 'pptp', label: 'VPN · PPTP' },
			{ id: 'softether', label: 'VPN · SoftEther' }
		];
		const TABLE_TAB = {
			'cbi-yongqiang-pppoe_account': 'pppoe',
			'cbi-yongqiang-voice_ext': 'voice',
			'cbi-yongqiang-pptp_account': 'pptp'
		};

		function yqActivate(id, mapEl) {
			window.__yqTab = id;
			mapEl = mapEl || document.getElementById('cbi-yongqiang');
			if (!mapEl) return;
			const bar = mapEl.querySelector(':scope > .yq-tabs');
			if (bar) {
				bar.querySelectorAll('[data-yq-tab-btn]').forEach((b) =>
					b.classList.toggle('active', b.getAttribute('data-yq-tab-btn') === id));
			}
			mapEl.querySelectorAll(':scope > .cbi-section').forEach((s) => {
				s.hidden = (s.getAttribute('data-yq-tab') !== id);
			});
		}

		function yqInstallTabs(mapEl) {
			mapEl = mapEl || document.getElementById('cbi-yongqiang');
			if (!mapEl) return;
			const old = mapEl.querySelector(':scope > .yq-tabs');
			if (old) old.remove();
			const sections = Array.from(mapEl.querySelectorAll(':scope > .cbi-section'));
			const cards = sections.filter((s) => !s.classList.contains('cbi-tblsection'));
			const tables = sections.filter((s) => s.classList.contains('cbi-tblsection'));
			const bar = E('div', { class: 'yq-tabs' });
			TABS.forEach((t, i) => {
				bar.appendChild(E('button', {
					type: 'button', class: 'yq-tab', 'data-yq-tab-btn': t.id
				}, t.label));
				if (cards[i]) cards[i].setAttribute('data-yq-tab', t.id);
			});
			tables.forEach((s) => {
				if (TABLE_TAB[s.id]) s.setAttribute('data-yq-tab', TABLE_TAB[s.id]);
			});
			mapEl.insertBefore(bar, sections[0] || null);
			yqActivate(window.__yqTab || TABS[0].id, mapEl);
		}

		if (!window.__yqTabBound) {
			document.addEventListener('click', (ev) => {
				const btn = ev.target.closest('[data-yq-tab-btn]');
				if (btn) yqActivate(btn.getAttribute('data-yq-tab-btn'));
			});
			window.__yqTabBound = true;
		}

		const origRenderContents = m.renderContents.bind(m);
		m.renderContents = function () {
			return Promise.resolve(origRenderContents()).then((r) => {
				yqInstallTabs(r && r.id === 'cbi-yongqiang' ? r : null);
				return r;
			});
		};

		return m.render().then((node) => {
			const css = [
				'#cbi-yongqiang > .yq-tabs{display:flex;flex-wrap:wrap;gap:26px;margin:6px 0 16px;border-bottom:1px solid rgba(128,128,128,.18)}',
				'#cbi-yongqiang > .yq-tabs .yq-tab{cursor:pointer;padding:8px 2px 10px;border:0;border-bottom:2px solid transparent;background:none;color:inherit;opacity:.65;font-size:14px;font-weight:500;white-space:nowrap;transition:all .15s}',
				'#cbi-yongqiang > .yq-tabs .yq-tab:hover{opacity:1;color:#2f6fed}',
				'#cbi-yongqiang > .yq-tabs .yq-tab.active{opacity:1;color:#2f6fed;border-bottom-color:#2f6fed;font-weight:600}',
				'#cbi-yongqiang > .cbi-section[hidden]{display:none!important}',
				'#cbi-yongqiang .cbi-section-table-row{padding:6px 8px;margin-bottom:4px}'
			].join('\n');
			return E([E('style', { id: 'yq-layout-css' }, css), node]);
		});
	},

	/* 先提交 UCI 再应用服务，确保 yongqiang-ctl 读到的是刚保存的配置 */
	handleSaveApply(ev, mode) {
		return this.handleSave(ev)
			.then(() => uci.apply(10).catch(() => null))
			.then(() => fs.exec('/etc/init.d/yongqiang-ctl'))
			.then((res) => {
				ui.changes.init();
				if (res && res.code && res.code !== 0) {
					ui.addNotification(null, E('p', _('服务应用失败：%s').format(res.stderr || res.code)), 'error');
				} else {
					ui.addNotification(null, E('p', _('设置已保存并应用')), 'info');
				}
			})
			.catch((e) => {
				ui.addNotification(null, E('p', _('服务应用失败：%s').format(e)), 'error');
			});
	}
});
