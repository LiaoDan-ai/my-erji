<template>
	<view class="ob">
		<view class="ob-head">
			<view class="ob-seal">日</view>
			<text class="ob-title">欢迎来到日记本</text>
			<text class="ob-sub">每天 3 分钟，把一天过明白</text>
		</view>

		<view class="ob-body">
			<view v-for="(s, i) in slides" :key="i" class="ob-card" v-show="idx === i">
				<text class="ob-card-title">{{ s.title }}</text>
				<text class="ob-card-body">{{ s.body }}</text>
				<view class="ob-emoji">{{ s.emoji }}</view>
			</view>
		</view>

		<view class="ob-foot">
			<view class="ob-dots">
				<view v-for="(s, i) in slides" :key="i" class="ob-dot" :class="{ 'is-on': idx === i }"></view>
			</view>
			<button class="btn btn-accent btn-block" @click="next">
				{{ idx === slides.length - 1 ? '开始写今天的日记' : '下一步' }}
			</button>
			<text class="ob-skip" v-if="idx < slides.length - 1" @click="finish">跳过</text>
		</view>
	</view>
</template>

<script>
import { setSettings } from '../../utils/store.js';

/** 引导页 —— 对应 002 的 js/views/onboarding.js */
export default {
	data() {
		return {
			idx: 0,
			slides: [
				{
					emoji: '📝',
					title: '一天五小格',
					body: '开心的事、不开心的事、反思、改进、收获。不用写长篇，写清楚就行。',
				},
				{
					emoji: '💭',
					title: '写不出来？',
					body: '每个格子都有引导提问，照着答一句就行。最难的是第一句。',
				},
				{
					emoji: '🔒',
					title: '只有你能看到',
					body: '用密码把日记锁起来。数据存在你自己的服务器上，一号一库，互不可见。',
				},
			],
		};
	},
	methods: {
		next() {
			if (this.idx === this.slides.length - 1) return this.finish();
			this.idx++;
		},
		finish() {
			setSettings({ onboardingDone: true });
			uni.reLaunch({ url: '/pages/today/today' });
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.ob {
	min-height: 100vh;
	background: $paper;
	padding: 0 $sp-4;
	display: flex;
	flex-direction: column;
}
.ob-head {
	margin-top: 16vh;
	display: flex;
	flex-direction: column;
	align-items: center;
}
.ob-seal {
	width: 88rpx;
	height: 88rpx;
	border-radius: $radius-lg;
	background: $brand;
	color: #FFFFFF;
	font-size: 40rpx;
	font-weight: 700;
	display: flex;
	align-items: center;
	justify-content: center;
}
.ob-title {
	margin-top: $sp-3;
	font-size: $fs-xl;
	font-weight: 650;
	color: $ink;
}
.ob-sub { margin-top: 6rpx; font-size: $fs-sm; color: $ink-3; }
.ob-body { flex: 1; display: flex; align-items: center; }
.ob-card {
	width: 100%;
	background: $surface;
	border-radius: $radius-xl;
	padding: $sp-5;
	box-shadow: $lift-1;
	display: flex;
	flex-direction: column;
	gap: $sp-3;
}
.ob-card-title { font-size: $fs-lg; font-weight: 650; color: $ink; }
.ob-card-body { font-size: $fs-base; color: $ink-2; line-height: 1.7; }
.ob-emoji { font-size: 72rpx; text-align: center; margin-top: $sp-3; }
.ob-foot { padding-bottom: calc(#{$sp-6} + env(safe-area-inset-bottom)); }
.ob-dots {
	display: flex;
	justify-content: center;
	gap: 12rpx;
	margin-bottom: $sp-4;
}
.ob-dot {
	width: 14rpx;
	height: 14rpx;
	border-radius: 50%;
	background: $field-3;
}
.ob-dot.is-on { background: $brand; width: 32rpx; border-radius: $radius-pill; }
.ob-skip {
	display: block;
	text-align: center;
	margin-top: $sp-3;
	font-size: $fs-sm;
	color: $ink-3;
}
</style>
