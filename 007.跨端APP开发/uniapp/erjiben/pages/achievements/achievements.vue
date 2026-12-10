<template>
	<view class="app-shell">
		<view class="frame">
			<view class="topbar">
				<view class="topbar-l">
					<text class="topbar-title">成就</text>
					<text class="topbar-sub">连续 {{ streak.current }} 天 · 最长 {{ streak.longest }} 天</text>
				</view>
			</view>

			<scroll-view class="view" scroll-y>
				<!-- 连续记录徽章（用 002 的奖章 SVG 的替代：纯 CSS 圆形徽章） -->
				<view class="chart-card medal-card">
					<view class="medal">
						<view class="medal-seal">日</view>
						<view class="medal-meta">
							<view class="medal-num">{{ streak.current }}</view>
							<view class="medal-unit">天连续记录</view>
							<view class="medal-note">· 本月已记 {{ streak.thisMonth }} 天</view>
						</view>
					</view>
				</view>

				<view class="chart-card">
					<view class="chart-head">
						<view><text class="chart-title">里程碑</text></view>
					</view>
					<view class="ach-grid">
						<view v-for="a in milestones" :key="a.name" class="ach-item"
							:class="{ 'is-got': a.got }">
							<view class="ach-seal">{{ a.got ? '✓' : '·' }}</view>
							<text class="ach-name">{{ a.name }}</text>
							<text class="ach-desc">{{ a.desc }}</text>
							<view class="ach-track">
								<view class="ach-fill" :style="{ width: a.pct + '%' }"></view>
							</view>
							<text class="ach-progress">{{ a.progress }} / {{ a.target }} {{ a.unit }}</text>
						</view>
					</view>
				</view>

				<view class="chart-card">
					<view class="chart-head">
						<view><text class="chart-title">全部成就</text></view>
					</view>
					<view class="rows">
						<view v-for="a in all" :key="a.id" class="row">
							<view class="row-main">
								<view class="row-title">
									<text>{{ a.name }}</text>
									<text v-if="a.got" class="badge is-ok">已达成</text>
								</view>
								<view class="row-sub">{{ a.desc }}</view>
							</view>
							<view class="row-value">{{ a.progress }} / {{ a.target }}</view>
						</view>
					</view>
				</view>
				<view style="height: 60rpx"></view>
			</scroll-view>
		</view>
		<toast-host />
	</view>
</template>

<script>
import { achievements, computeStreak } from '../../utils/analytics.js';
import { allEntries } from '../../utils/store.js';

/** 成就页 —— 对应 002 的 js/views/achievements.js */
export default {
	data() {
		return { entries: [], streak: { current: 0, longest: 0, thisMonth: 0 } };
	},
	computed: {
		all() {
			return achievements(this.entries, this.streak);
		},
		milestones() {
			return this.all.filter(a => a.unit === '天');
		},
	},
	async onShow() {
		this.entries = await allEntries().catch(() => []);
		this.streak = computeStreak(this.entries);
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.medal-card { display: flex; justify-content: center; }
.medal { display: flex; align-items: center; gap: $sp-4; }
.medal-seal {
	width: 104rpx;
	height: 104rpx;
	border-radius: 50%;
	background: $brand;
	color: #FFFFFF;
	font-size: 44rpx;
	font-weight: 700;
	display: flex;
	align-items: center;
	justify-content: center;
}
.medal-num { font-size: $fs-hero; font-weight: 700; color: $ink; line-height: 1; }
.medal-unit { font-size: $fs-sm; color: $ink-2; }
.medal-note { font-size: $fs-xs; color: $ink-3; margin-top: 4rpx; }

.ach-grid { display: flex; flex-wrap: wrap; gap: $sp-3; }
.ach-item {
	flex: 1 1 300rpx;
	padding: $sp-3;
	border-radius: $radius;
	background: $field-2;
}
.ach-item.is-got { background: $field-7; }
.ach-seal {
	width: 44rpx; height: 44rpx;
	border-radius: 50%;
	background: $surface;
	color: $good;
	display: flex; align-items: center; justify-content: center;
	font-size: $fs-sm;
}
.ach-name { display: block; font-size: $fs-base; font-weight: 650; color: $ink; margin-top: $sp-2; }
.ach-desc { display: block; font-size: $fs-xs; color: $ink-3; }
.ach-track {
	height: 8rpx;
	border-radius: $radius-pill;
	background: $surface;
	margin-top: $sp-2;
	overflow: hidden;
}
.ach-fill { height: 100%; background: $brand; }
.ach-item.is-got .ach-fill { background: $good; }
.ach-progress { display: block; font-size: $fs-xs; color: $ink-4; margin-top: 4rpx; }
</style>
