<template>
	<view class="reg-page">
		<view class="reg-head">
			<text class="reg-title">起个用户名</text>
			<text class="reg-sub">用密码把日记锁起来</text>
		</view>

		<view class="login-form">
			<view class="field">
				<text class="field-label">用户名</text>
				<input class="input" v-model="username" placeholder="2–20 个字，中文 / 字母 / 数字 / 下划线" />
			</view>
			<view class="field">
				<text class="field-label">密码</text>
				<input class="input" v-model="password" password placeholder="至少 8 位，含字母和数字" />
				<view class="strength" v-if="password">
					<view class="strength-track">
						<view class="strength-fill" :class="'is-' + strength.tone"
							:style="{ width: strength.pct + '%' }"></view>
					</view>
					<text class="strength-text">强度：{{ strength.label }}</text>
				</view>
			</view>
			<view class="field">
				<text class="field-label">确认密码</text>
				<input class="input" v-model="confirm" password placeholder="再输一次" />
			</view>

			<view v-if="err" class="login-err">{{ err }}</view>

			<button class="btn btn-accent btn-block" :disabled="busy" @click="submit">
				{{ busy ? '正在创建…' : '注册并保护我的日记' }}
			</button>

			<view class="login-links">
				<text class="login-link" @click="goLogin">已有账号，去登录</text>
			</view>
		</view>

		<text class="login-foot">账号会存在服务器上。忘记密码需要用注册时给出的恢复码。</text>
		<toast-host />

		<!-- 恢复码弹层 -->
		<view v-if="showRecovery" class="mask" @click="closeRecovery">
			<view class="sheet" @click.stop>
				<text class="sheet-title">把恢复码存好</text>
				<text class="sheet-body">它只会出现这一次。服务端不保存明文，这串码是你唯一的退路。</text>
				<view class="recovery-code">{{ recoveryCode }}</view>
				<text class="sheet-body">建议截图或抄在纸上。以后在登录页点「忘记密码」就能用它重置。</text>
				<view class="sheet-actions">
					<button class="btn btn-accent btn-block" @click="closeRecovery">我已保存，进入应用</button>
				</view>
			</view>
		</view>
	</view>
</template>

<script>
import { auth } from '../../utils/api.js';

/** 注册页 —— 对应 002 的 js/views/register.js */
export default {
	data() {
		return {
			username: '', password: '', confirm: '',
			err: '', busy: false,
			showRecovery: false, recoveryCode: '',
		};
	},
	computed: {
		strength() {
			const v = this.password;
			if (!v) return { score: 0, label: '未填写', tone: 'weak', pct: 0 };
			let score = 0;
			if (v.length >= 8) score++;
			if (v.length >= 12) score++;
			if (/[a-z]/.test(v) && /[A-Z]/.test(v)) score++;
			if (/\d/.test(v)) score++;
			if (/[^a-zA-Z0-9]/.test(v)) score++;
			const labels = ['很弱', '弱', '一般', '较强', '很强'];
			const tones = ['weak', 'weak', 'mid', 'good', 'good'];
			const i = Math.min(4, Math.max(0, score - 1));
			return { score, label: labels[i], tone: tones[i], pct: Math.min(100, (score / 5) * 100) };
		},
	},
	methods: {
		async submit() {
			if (this.busy) return;
			this.err = '';
			if (!this.username.trim()) { this.err = '请填写用户名'; return; }
			if (this.password.length < 8) { this.err = '密码至少 8 位'; return; }
			if (this.password !== this.confirm) { this.err = '两次输入的密码不一样'; return; }

			this.busy = true;
			try {
				const d = await auth.register(this.username.trim(), this.password);
				this.recoveryCode = d.recovery_code || '';
				this.showRecovery = true;
			} catch (e) {
				this.err = e.message || '注册失败';
			} finally {
				this.busy = false;
			}
		},
		closeRecovery() {
			this.showRecovery = false;
			uni.reLaunch({ url: '/pages/today/today' });
		},
		goLogin() {
			uni.navigateBack({ delta: 1, fail: () => uni.redirectTo({ url: '/pages/login/login' }) });
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.reg-page {
	min-height: 100vh;
	background: $paper;
	padding: 0 $sp-4;
	display: flex;
	flex-direction: column;
	align-items: center;
}
.reg-head {
	margin-top: 12vh;
	display: flex;
	flex-direction: column;
	align-items: center;
	margin-bottom: $sp-5;
}
.reg-title { font-size: $fs-xl; font-weight: 650; color: $ink; }
.reg-sub { margin-top: 6rpx; font-size: $fs-sm; color: $ink-3; }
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
.login-err { font-size: $fs-sm; color: $critical; min-height: 34rpx; }
.login-links { display: flex; justify-content: space-between; margin-top: $sp-2; }
.login-link { font-size: $fs-sm; color: $purple-deep; }
.login-foot { margin-top: $sp-5; font-size: $fs-xs; color: $ink-4; }

.strength { margin-top: $sp-2; }
.strength-track {
	height: 8rpx;
	border-radius: $radius-pill;
	background: $field-2;
	overflow: hidden;
}
.strength-fill { height: 100%; background: $critical; }
.strength-fill.is-mid { background: $amber; }
.strength-fill.is-good { background: $good; }
.strength-text { font-size: $fs-xs; color: $ink-3; }

/* 恢复码弹层 */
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
