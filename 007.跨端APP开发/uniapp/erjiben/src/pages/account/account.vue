<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="icon-btn" @click="back">‹</text>
					<text class="topbar-title">账号</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<view class="chart-card account-card">
					<view class="account-avatar">{{ (user.username || '?').slice(0, 1) }}</view>
					<view class="account-meta">
						<view class="account-name">{{ user.username || '未登录' }}</view>
						<view class="account-sub">数据存在你的服务器上 · 一号一库隔离</view>
					</view>
				</view>

				<view class="chart-card">
					<view class="rows">
						<view class="row" @click="rename">
							<view class="row-main">
								<view class="row-title">修改用户名</view>
								<view class="row-sub">当前：{{ user.username }}</view>
							</view>
							<view class="row-value">›</view>
						</view>
						<view class="row" @click="changePwd">
							<view class="row-main">
								<view class="row-title">修改密码</view>
								<view class="row-sub">需要先验证当前密码</view>
							</view>
							<view class="row-value">›</view>
						</view>
						<view class="row" @click="regenCode">
							<view class="row-main">
								<view class="row-title">重新生成恢复码</view>
								<view class="row-sub">忘记密码时用它重置</view>
							</view>
							<view class="row-value">›</view>
						</view>
						<view class="row" @click="logout">
							<view class="row-main"><view class="row-title">退出登录</view>
								<view class="row-sub">退出后需要密码才能再次打开</view></view>
							<view class="row-value">›</view>
						</view>
					</view>
				</view>

				<view class="chart-card">
					<view class="rows">
						<view class="row" @click="deleteAccount">
							<view class="row-main">
								<view class="row-title is-danger">注销账号并删除数据</view>
								<view class="row-sub">账号和全部日记会被物理删除，无法恢复</view>
							</view>
							<view class="row-value">›</view>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>
		<toast-host />

		<!-- 恢复码弹层 -->
		<view v-if="newCode" class="mask" @click="newCode = ''">
			<view class="sheet" @click.stop>
				<text class="sheet-title">新的恢复码</text>
				<text class="sheet-body">旧的恢复码已经作废。这串只出现这一次。</text>
				<view class="recovery-code">{{ newCode }}</view>
				<view class="sheet-actions">
					<button class="btn btn-accent btn-block" @click="newCode = ''">我已保存</button>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { auth, clearSession, getCachedUser } from '../../utils/api.js';
import { confirm, prompt, toast } from '../../utils/toast.js';

/** 账号页 —— 对应 002 的 js/views/account.js */
export default {
	data() {
		return { user: getCachedUser() || {}, newCode: '' };
	},
	methods: {
		back() { uni.navigateBack({ delta: 1, fail: () => uni.reLaunch({ url: '/pages/settings/settings' }) }); },

		async rename() {
			const n = await prompt({ title: '修改用户名', placeholderText: '新的用户名' });
			if (!n) return;
			try {
				await auth.renameUsername(n.trim());
				this.user = getCachedUser() || {};
				toast('用户名已修改', 'good');
			} catch (e) { toast(e.message || '改名失败', 'warn'); }
		},

		async changePwd() {
			const cur = await prompt({ title: '验证当前密码', placeholderText: '当前密码' });
			if (!cur) return;
			const nxt = await prompt({ title: '设置新密码', placeholderText: '至少 8 位，含字母和数字' });
			if (!nxt) return;
			try {
				await auth.changePassword(cur, nxt);
				toast('密码已修改', 'good');
			} catch (e) { toast(e.message || '改密码失败', 'warn'); }
		},

		async regenCode() {
			const pwd = await prompt({ title: '验证当前密码', placeholderText: '当前密码' });
			if (!pwd) return;
			try {
				const d = await auth.regenerateRecovery(pwd);
				this.newCode = d.recovery_code || '';
			} catch (e) { toast(e.message || '生成失败', 'warn'); }
		},

		async logout() {
			const ok = await confirm({
				title: '退出登录？',
				message: '退出后需要密码才能再次打开。',
				confirmLabel: '退出',
			});
			if (!ok) return;
			await auth.logout();
			clearSession();
			uni.reLaunch({ url: '/pages/login/login' });
		},

		async deleteAccount() {
			const ok = await confirm({
				title: '注销账号并删除全部数据？',
				message: '账号和全部日记、附件会被物理删除，无法恢复。建议先导出备份。',
				confirmLabel: '全部删除',
				danger: true,
			});
			if (!ok) return;
			const pwd = await prompt({ title: '验证当前密码', placeholderText: '当前密码' });
			if (!pwd) return;
			try {
				await auth.deleteAccount(pwd);
				clearSession();
				toast('账号与数据已删除', 'good');
				uni.reLaunch({ url: '/pages/login/login' });
			} catch (e) { toast(e.message || '注销失败', 'warn'); }
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.account-card { display: flex; align-items: center; gap: $sp-3; }
.account-avatar {
	width: 88rpx; height: 88rpx; flex: none;
	border-radius: 50%;
	background: $field-4;
	color: $ink-2;
	font-size: 36rpx; font-weight: 650;
	display: flex; align-items: center; justify-content: center;
}
.account-meta { flex: 1; min-width: 0; }
.account-name { font-size: $fs-lg; font-weight: 650; color: $ink; }
.account-sub { font-size: $fs-xs; color: $ink-3; margin-top: 4rpx; }
.row-title.is-danger { color: $critical; }

.mask {
	position: fixed;
	left: 0; right: 0; top: 0; bottom: 0;
	background: rgba(29, 33, 41, .45);
	display: flex;
	align-items: flex-end;
	z-index: 100;
}
.sheet {
	width: 100%;
	background: $surface;
	border-radius: $radius-xl $radius-xl 0 0;
	padding: $sp-5;
	display: flex;
	flex-direction: column;
	gap: $sp-3;
}
.sheet-title { font-size: $fs-lg; font-weight: 650; color: $ink; }
.sheet-body { font-size: $fs-sm; color: $ink-2; line-height: 1.7; }
.recovery-code {
	font-family: $font-mono;
	font-size: $fs-xl;
	letter-spacing: 2rpx;
	text-align: center;
	padding: $sp-3;
	background: $field;
	border-radius: $radius;
	color: $brand-deep;
}
.sheet-actions { margin-top: $sp-2; }
</style>
