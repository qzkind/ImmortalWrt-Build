#!/bin/bash
# OpenWrt 自定义配置脚本
# 用法: bash custom.sh <LAN_IP> <PASSWORD> [USERNAME]

LAN_IP="${1:-192.168.1.1}"
PASSWORD="${2:-password}"
USERNAME="${3:-root}"

echo ">>> 应用自定义设置"
echo "    LAN IP : $LAN_IP"
echo "    用户   : $USERNAME"
echo "    密码   : ****"

# ==============================
# 创建 files 目录用于文件覆盖
# ==============================
mkdir -p files/etc/config
mkdir -p files/etc/uci-defaults

# ==============================
# 1. LAN IP 设置
# ==============================
cat > files/etc/config/network << NETEOF
config interface 'loopback'
	option device 'lo'
	option proto 'static'
	option ipaddr '127.0.0.1'
	option netmask '255.0.0.0'

config globals 'globals'
	option ula_prefix 'fd00::/48'

config interface 'lan'
	option device 'br-lan'
	option proto 'static'
	option ipaddr '${LAN_IP}'
	option netmask '255.255.255.0'
	option ip6assign '60'

config interface 'wan'
	option device 'eth1'
	option proto 'dhcp'

config interface 'wan6'
	option device 'eth1'
	option proto 'dhcpv6'
NETEOF

echo "    ✅ LAN IP 已设置为 ${LAN_IP}"

# ==============================
# 2. 密码设置（生成 shadow 格式）
# ==============================
# 使用 openssl 生成加盐 SHA-512 哈希
SHADOW_PW=$(openssl passwd -6 -salt "$(openssl rand -base64 6)" "${PASSWORD}")

cat > files/etc/shadow << EOF
root:${SHADOW_PW}:20000:0:99999:7:::
daemon:*:0:0:99999:7:::
ftp:*:0:0:99999:7:::
network:*:0:0:99999:7:::
nobody:*:0:0:99999:7:::
ntp:*:0:0:99999:7:::
dnsmasq:*:0:0:99999:7:::
logd:*:0:0:99999:7:::
ubus:*:0:0:99999:7:::
EOF

echo "    ✅ root 密码已设置"

# ==============================
# 3. 用户名设置（非 root 时创建用户）
# ==============================
if [ "${USERNAME}" != "root" ]; then
  # 添加用户到 /etc/passwd
  cat > files/etc/passwd << EOF
root:x:0:0:root:/root:/bin/ash
daemon:*:1:1:daemon:/var:/bin/false
ftp:*:55:55:ftp:/home/ftp:/bin/false
network:*:101:101:network:/var:/bin/false
nobody:*:65534:65534:nobody:/var:/bin/false
ntp:x:123:123:ntp:/var/run/ntp:/bin/false
dnsmasq:x:453:453:dnsmasq:/var/run/dnsmasq:/bin/false
logd:x:514:514:logd:/var/run/logd:/bin/false
ubus:x:81:81:ubus:/var/run/ubus:/bin/false
${USERNAME}:x:1000:1000:${USERNAME}:/home/${USERNAME}:/bin/ash
EOF

  # 新用户 shadow 条目（初始登录不设密码，首次登录需设置）
  echo "${USERNAME}:${SHADOW_PW}:20000:0:99999:7:::" >> files/etc/shadow

  # 创建 home 目录
  mkdir -p "files/home/${USERNAME}"

  echo "    ✅ 用户 ${USERNAME} 已创建"
fi

# ==============================
# 4. 可选：uci-defaults 脚本（首次启动执行）
# ==============================
cat > files/etc/uci-defaults/99-custom-settings << UCIEOF
#!/bin/sh
# 首次启动自动执行的设置

# 设置主机名
uci set system.@system[0].hostname='OpenWrt'

# 设置时区
uci set system.@system[0].timezone='CST-8'
uci set system.@system[0].zonename='Asia/Shanghai'

uci commit system

exit 0
UCIEOF
chmod +x files/etc/uci-defaults/99-custom-settings

echo "    ✅ 时区已设置为 Asia/Shanghai"

# ==============================
# 5. 合并仓库自带 files 覆盖文件（wireless / acsd / uci-defaults 等）
#    仓库根目录 files/ 会整体合并进 openwrt/files/，随镜像打包
# ==============================
if [ -d "../files" ]; then
  cp -rf ../files/. ./files/
  echo "    ✅ 已合并仓库 files 覆盖文件"
  # 修正可执行权限：uci-defaults / init.d / usr/sbin 下的脚本与二进制需要 +x
  find ./files -type f \( -path '*/uci-defaults/*' -o -path '*/init.d/*' -o -path '*/usr/sbin/*' \) -exec chmod +x {} \;
  echo "    ✅ 已修正 files 可执行权限"
else
  echo "    ⚠️ 未找到仓库 files 目录，跳过合并"
fi

echo ">>> 自定义设置完成"