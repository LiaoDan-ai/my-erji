<template>
	<view class="seg">
		<view v-if="!total" class="chart-empty">{{ emptyText }}</view>
		<view v-else class="seg-bar">
			<view
				v-for="(s, i) in segments"
				:key="i"
				class="seg-cell"
				:style="{ width: pct(s.value) + '%', background: s.color }"
			></view>
		</view>
		<view v-if="total" class="seg-legend">
			<view v-for="(s, i) in segments" :key="i" class="seg-item">
				<view class="seg-dot" :style="{ background: s.color }"></view>
				<text class="seg-label">{{ s.label }}</text>
				<text class="seg-count">{{ s.value }}</text>
			</view>
		</view>
	</view>
</template>

<script>
/**
 * 分布条（对应 002 的 charts.js 的 segmentedBar）。
 */
export default {
	name: 'segmented-bar',
	props: {
		segments: { type: Array, default: () => [] },
		emptyText: { type: String, default: '还没有数据' },
	},
	computed: {
		total() {
			return this.segments.reduce((s, x) => s + (Number(x.value) || 0), 0);
		},
	},
	methods: {
		pct(v) {
			if (!this.total) return 0;
			return Math.max(0, ((Number(v) || 0) / this.total) * 100);
		},
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.seg { width: 100%; }
.seg-bar {
	display: flex;
	height: 28rpx;
	border-radius: $radius-pill;
	overflow: hidden;
	background: $field-2;
}
.seg-cell { height: 100%; }
.seg-legend {
	display: flex;
	flex-wrap: wrap;
	gap: $sp-2 $sp-4;
	margin-top: $sp-3;
}
.seg-item {
	display: flex;
	align-items: center;
	gap: 8rpx;
	font-size: $fs-sm;
	color: $ink-2;
}
.seg-dot {
	width: 16rpx;
	height: 16rpx;
	border-radius: 50%;
	flex: none;
}
.seg-count {
	color: $ink;
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}
.chart-empty {
	padding: $sp-6 0;
	text-align: center;
	color: $ink-3;
	font-size: $fs-sm;
}
</style>
