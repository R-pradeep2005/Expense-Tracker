import { registerWidget } from './src/widget/widget';

registerWidget();

// Must come after the widget is registered.
require('expo-router/entry');
