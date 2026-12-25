import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Slice } from '@/lib/summary';
import { colors } from '@/theme';

const HEIGHT = 260;
const RADIUS = 58;
const LABEL_WIDTH = 96;
const LABEL_HEIGHT = 40;
/** Labels that fit down one side. Anything beyond is still named in the list below the chart. */
const MAX_PER_SIDE = Math.floor(HEIGHT / LABEL_HEIGHT);

type Label = { slice: Slice; angle: number; right: boolean; y: number };

/** Moves labels apart so none overlap, keeping them in order and inside the chart. */
function spread(labels: Label[]): Label[] {
  const kept = [...labels]
    .sort((a, b) => b.slice.share - a.slice.share)
    .slice(0, MAX_PER_SIDE)
    .sort((a, b) => a.y - b.y);
  const half = LABEL_HEIGHT / 2;
  let floor = half;
  for (const label of kept) {
    label.y = Math.max(label.y, floor);
    floor = label.y + LABEL_HEIGHT;
  }
  let ceiling = HEIGHT - half;
  for (const label of [...kept].reverse()) {
    label.y = Math.min(label.y, ceiling);
    ceiling = label.y - LABEL_HEIGHT;
  }
  return kept;
}

export function PieChart({ slices }: { slices: Slice[] }) {
  const [width, setWidth] = useState(0);
  const cx = width / 2;
  const cy = HEIGHT / 2;
  // Angles run clockwise from 12 o'clock.
  const at = (angle: number, radius: number) => [cx + Math.sin(angle) * radius, cy - Math.cos(angle) * radius] as const;

  let angle = 0;
  const wedges = slices.map((slice) => {
    const start = angle;
    angle += slice.share * Math.PI * 2;
    return { slice, start, end: angle, middle: (start + angle) / 2 };
  });
  const labels = wedges.map(({ slice, middle }): Label => ({
    slice,
    angle: middle,
    right: middle < Math.PI,
    y: at(middle, RADIUS + 24)[1],
  }));
  const placed = [...spread(labels.filter((l) => l.right)), ...spread(labels.filter((l) => !l.right))];

  return (
    <View style={{ height: HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT}>
          {wedges.length === 1 ? (
            <Circle cx={cx} cy={cy} r={RADIUS} fill={wedges[0].slice.category.color} />
          ) : (
            wedges.map(({ slice, start, end }) => {
              const [x1, y1] = at(start, RADIUS);
              const [x2, y2] = at(end, RADIUS);
              return (
                <Path
                  key={slice.category.id}
                  d={`M${cx} ${cy}L${x1} ${y1}A${RADIUS} ${RADIUS} 0 ${end - start > Math.PI ? 1 : 0} 1 ${x2} ${y2}Z`}
                  fill={slice.category.color}
                  stroke={colors.background}
                  strokeWidth={2}
                  strokeLinejoin="round"
                />
              );
            })
          )}
          {placed.map((label) => {
            const [x1, y1] = at(label.angle, RADIUS + 1);
            const [x2, y2] = at(label.angle, RADIUS + 14);
            const edge = label.right ? width - LABEL_WIDTH - 4 : LABEL_WIDTH + 4;
            return (
              <Path
                key={label.slice.category.id}
                d={`M${x1} ${y1}Q${x2} ${y2} ${edge} ${label.y}`}
                stroke={label.slice.category.color}
                strokeWidth={1.5}
                fill="none"
              />
            );
          })}
        </Svg>
      )}
      {width > 0 &&
        placed.map(({ slice, right, y }) => (
          <View
            key={slice.category.id}
            style={[styles.label, { top: y - LABEL_HEIGHT / 2 }, right ? { right: 0 } : { left: 0, alignItems: 'flex-end' }]}
          >
            <Text style={styles.name} numberOfLines={1}>{slice.category.emoji} {slice.category.name}</Text>
            <Text style={styles.share}>{(slice.share * 100).toFixed(1)} %</Text>
          </View>
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', width: LABEL_WIDTH, height: LABEL_HEIGHT, justifyContent: 'center' },
  name: { color: colors.text, fontSize: 13, fontWeight: '700' },
  share: { color: colors.text, fontSize: 13 },
});
