import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import BikerHomeScreen from '../screens/biker/BikerHomeScreen';
import BikerBidsScreen from '../screens/biker/BikerBidsScreen';
import BikerProfileScreen from '../screens/biker/BikerProfileScreen';
import AssignmentScreen from '../screens/account/AssignmentScreen';
import { tabOptions } from './tabOptions';

const Tab = createBottomTabNavigator();

export default function BikerNavigator() {
  return <Tab.Navigator screenOptions={{ ...tabOptions, tabBarLabelPosition: 'below-icon' }}>
    <Tab.Screen name="Home" component={BikerHomeScreen} />
    <Tab.Screen name="Offers" component={BikerBidsScreen} options={{ title: 'My Offers' }} />
    <Tab.Screen name="Active" component={AssignmentScreen} options={{ title: 'Active Ride' }} />
    <Tab.Screen name="Profile" component={BikerProfileScreen} />
  </Tab.Navigator>;
}
