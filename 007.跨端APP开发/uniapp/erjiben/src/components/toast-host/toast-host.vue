<template>
	<view class="toast-host" v-if="toasts.length">
		<view v-for="t in toasts" :key="t.id" class="toast" :class="{ 'is-warn': t.kind === 'warn', 'is-good': t.kind === 'good' }">
			{{ t.text }}
		</view>
	</view>
</template>

<script>
import { toasts } from '../../utils/toast.js';

/** 全局轻提示容器。每个页面根节点放一个 <toast-host /> 即可。 */
export default {
	name: 'toast-host',
	data() {
		return { toasts };
	},
};
</script>

<style lang="scss" scoped>
@import '../../uni.scss';

.toast-host {
	position: fixed;
	left: 0; right: 0; bottom: 160rpx;
	z-index: 200;
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: $sp-2;
	pointer-events: none;
}
.toast {
	max-width: 620rpx;
	padding: 20rpx 28rpx;
	border-radius: $radius;
	background: $ink;
	color: $surface;
	font-size: $fs-sm;
	box-shadow: $lift-2;
}
.toast.is-warn { background: $critical; }
.toast.is-good { background: $good; }
</style>
