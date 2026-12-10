<template>
	<view class="login-page">
		<view class="login-head">
			<view class="login-seal">日</view>
			<text class="login-title">日记本</text>
			<text class="login-sub">登录后才能查看你的日记</text>
		</view>

		<view class="login-form">
			<view class="field">
				<text class="field-label">用户名</text>
				<input class="input" v-model="username" placeholder="你的用户名" :adjust-position="true" />
			</view>
			<view class="field">
				<text class="field-label">密码</text>
				<input class="input" v-model="password" password placeholder="密码" :adjust-position="true"
					@confirm="submit" />
			</view>

			<view v-if="err" class="login-err">{{ err }}</view>

			<button class="btn btn-accent btn-block" :disabled="busy" @click="submit">
				{{ busy ? '正在验证…' : '登录' }}
			</button>

			<view class="login-links">
				<text class="login-link" @click="openRecover">忘记密码？</text>
				<text class="login-link" @click="goRegister">注册新账号</text>
			</view>
		</view>

		<text class="login-foot">账号与数据都存在你的服务器上</text>
		<toast-host />
	</view>
</template>

<script>
import { auth } from '../../utils/api.js';
import { confirm, prompt, toast } from '../../utils/toast.js';

/** 登录页 —— 对应 002 的 js/views/login.js */
export default {
	data() {
		return { username: '', password: '', err: '', busy: false };
	},
	methods: {
		async submit() {
			if (this.busy) return;
			this.err = '';
			if (!this.username.trim()) { this.err = '请填写用户名'; return; }
			if (!this.password) { this.err = '请填写密码'; return; }

			this.busy = true;
			try {
				const d = await auth.login(this.username.trim(), this.password);
				const s = await import('../../utils/store.js');
				await s.pullSettingsFromServer();
				uni.reLaunch({ url: '/pages/today/today' });
			} catch (e) {
				this.err = e.message || '登录失败';
				this.password = '';
			} finally {
				this.busy = false;
			}
		},
		goRegister() {
			uni.navigateTo({ url: '/pages/register/register' });
		},
		async openRecover() {
			const r = await prompt({
				title: '用恢复码重置密码',
				placeholderText: '用户名',
			});
			if (!r) return;
			const code = await prompt({ title: '恢复码', placeholderText: '形如 7K2M-9QHT' });
			if (!code) return;
			const pwd = await prompt({ title: '设置新密码', placeholderText: '至少 8 位，含字母和数字' });
			if (!pwd) return;
			try {
				await auth.resetWithRecovery(r.trim(), code.trim(), pwd.trim());
				toast('密码已重置，请用新密码登录', 'good');
				this.password = '';
			} catch (e) {
				toast(e.message || '重置失败', 'warn');
			}
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.login-page {
	min-height: 100vh;
	background: $paper;
	padding: 0 $sp-4;
	display: flex;
	flex-direction: column;
	align-items: center;
}
.login-head {
	margin-top: 18vh;
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-bottom: $sp-6;
}
.login-seal {
	width: 96rpx;
	height: 96rpx;
	border-radius: $radius-lg;
	background: $brand;
	color: #FFFFFF;
	font-size: 44rpx;
	font-weight: 700;
	display: flex;
	align-items: center;
	justify-content: center;
}
.login-title {
	margin-top: $sp-3;
	font-size: $fs-xl;
	font-weight: 650;
	color: $ink;
}
.login-sub {
	margin-top: 6rpx;
	font-size: $fs-sm;
	color: $ink-3;
}
.login-form {
	width: 100%;
	max-width: 620rpx;
	background: $surface;
	border-radius: $radius-xl;
	padding: $sp-5;
	box-shadow: $lift-1;
	display: flex;
	flex-direction: column;
	gap: $sp-3;
}
.login-err {
	font-size: $fs-sm;
	color: $critical;
	min-height: 34rpx;
}
.login-links {
	display: flex;
	justify-content: space-between;
	margin-top: $sp-2;
}
.login-link {
	font-size: $fs-sm;
	color: $purple-deep;
}
.login-foot {
	margin-top: $sp-5;
	font-size: $fs-xs;
	color: $ink-4;
}
</style>
