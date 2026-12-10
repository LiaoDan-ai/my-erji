<template>
	<view class="launch">
		<view class="launch-seal">日</view>
		<text class="launch-name">日记本</text>
		<text class="launch-tip">正在打开你的日记…</text>
	</view>
</template>

<script>
import { getCachedUser, getToken } from '../../utils/api.js';
import { getSettings } from '../../utils/store.js';

/**
 * 启动页 —— 守卫页。
 * 对应 002 的 main.js 里的 boot()：
 * 检查登录态 → 有令牌去服务端确认 → 按情况进今日 / 引导 / 登录。
 */
export default {
	onLoad() {
		this.route();
	},
	methods: {
		async route() {
			const token = getToken();
			const user = getCachedUser();

			if (!token || !user) {
				uni.redirectTo({ url: '/pages/login/login' });
				return;
			}

			// 向服务端确认令牌是否还有效（可能已被管理员强制下线）
			try {
				const { auth } = await import('../../utils/api.js');
				await auth.me();
			} catch (e) {
				uni.redirectTo({ url: '/pages/login/login' });
				return;
			}

			const s = getSettings();
			uni.redirectTo({
				url: s.onboardingDone ? '/pages/today/today' : '/pages/onboarding/onboarding',
			});
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.launch {
	min-height: 100vh;
	background: $paper;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
}
.launch-seal {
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
.launch-name {
	margin-top: $sp-3;
	font-size: $fs-xl;
	font-weight: 650;
	color: $ink;
}
.launch-tip {
	margin-top: $sp-2;
	font-size: $fs-sm;
	color: $ink-3;
}
</style>
