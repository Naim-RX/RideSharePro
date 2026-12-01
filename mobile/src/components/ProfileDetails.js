import {useCallback,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {useAuth} from '../context/AuthContext';
import {createAccountService} from '../services/accountService';
import {ErrorMessage,SecondaryButton} from './index';
import {colors,spacing,typography} from '../theme';
export default function ProfileDetails({navigation}){
 const auth=useAuth(),[profile,setProfile]=useState(auth.profile),[error,setError]=useState('');const version=useRef(0);
 const load=useCallback(async()=>{const current=++version.current;try{const value=await createAccountService().profile(auth.session.user.id);if(current===version.current){setProfile(value);setError('');}}catch(e){if(current===version.current)setError(e.message);}},[auth.session.user.id]);
 useFocusEffect(useCallback(()=>{load();return()=>{version.current++;};},[load]));
 return <View style={{gap:spacing.sm}}>
  {[['Full name',profile.full_name],['Email',auth.session.user.email],['Mobile number',profile.mobile],['Account role',profile.role]].map(([label,value])=><View key={label}><Text style={{...typography.label,color:colors.secondaryText}}>{label}</Text><Text style={{...typography.body,color:colors.text}}>{value}</Text></View>)}
  <ErrorMessage message={error} onRetry={load} />
  <SecondaryButton title="Edit Profile" onPress={()=>navigation.navigate('EditProfile')} />
  {['customer','biker'].includes(profile.role)?<SecondaryButton title="Complaints" onPress={()=>navigation.navigate('Complaints')} />:null}
 </View>;
}
