import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import BikerHomeScreen from '../screens/biker/BikerHomeScreen';
import BikerHistoryScreen from '../screens/biker/BikerHistoryScreen';
import BikerProfileScreen from '../screens/biker/BikerProfileScreen';
import { tabOptions } from './tabOptions';
const Tab = createBottomTabNavigator();
export default function BikerNavigator() {
  return <Tab.Navigator screenOptions={tabOptions}>
    <Tab.Screen name="Home" component={BikerHomeScreen} /><Tab.Screen name="History" component={BikerHistoryScreen} /><Tab.Screen name="Profile" component={BikerProfileScreen} />
  </Tab.Navigator>;
}
