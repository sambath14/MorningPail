import { ActivityIndicator } from 'react-native';

const Loader = ({ color, size }:{color?:string,size?:'small'|'large'}) => {
  return <ActivityIndicator size={size ?? 'large'} color={color ?? '#fff'} />;
};

export default Loader;
