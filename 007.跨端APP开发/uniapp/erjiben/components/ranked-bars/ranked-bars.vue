<template>
	<view class="ranked">
		<view v-if="!items.length" class="chart-empty">{{ emptyText }}</view>
		<view v-for="(it, i) in items" :key="i" class="rank-row">
			<text class="rank-label">{{ it.label }}</text>
			<view class="rank-track">
				<view class="rank-fill" :style="{ width: pct(it.value) + '%', background: color }"></view>
			</view>
			<text class="rank-value">{{ it.value }}{{ unit }}</text>
		</view>
	</view>
</template>

<script>
/**
 * 排行条（对应 002 的 charts.js 的 rankedBars）。
 * 用 view 拼接而非 canvas —— 视觉一致且跨端更稳。
 */
export default {
	name: 'ranked-bars',
	props: {
		items: { type: Array, default: () => [] },
		color: { type: String, default: '#C0803C' },
		unit: { type: String, default: '次' },
		emptyText: { type: String, default: '还没有数据' },
	},
	computed: {
		max() {
			return Math.max(1, ...this.items.map(i => Number(i.value) || 0));
		},
	},
	methods: {
		pct(v) {
			return Math.max(0, Math.min(100, ((Number(v) || 0) / this.max) * 100));
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.ranked { width: 100%; }
.rank-row {
	display: flex;
	align-items: center;
	gap: $sp-2;
	padding: 10rpx 0;
}
.rank-label {
	width: 180rpx;
	flex: none;
	font-size: $fs-sm;
	color: $ink-2;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}
.rank-track {
	flex: 1;
	height: 20rpx;
	border-radius: $radius-pill;
	background: $field-2;
	overflow: hidden;
}
.rank-fill {
	height: 100%;
	border-radius: $radius-pill;
	transition: width .3s ease;
}
.rank-value {
	width: 90rpx;
	flex: none;
	text-align: right;
	font-size: $fs-sm;
	color: $ink-2;
	font-variant-numeric: tabular-nums;
}
.chart-empty {
	padding: $sp-6 0;
	text-align: center;
	color: $ink-3;
	font-size: $fs-sm;
}
</style>
